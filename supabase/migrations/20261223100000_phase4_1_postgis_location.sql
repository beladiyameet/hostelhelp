begin;
create extension if not exists postgis with schema extensions;

create sequence hh_access.property_pin_revision;
revoke all on sequence hh_access.property_pin_revision from public,anon,authenticated,service_role;
create table hh_access.property_location (
 property_id uuid primary key references public.properties(id) on delete cascade,
 latitude numeric not null check (latitude between -90 and 90),
 longitude numeric not null check (longitude between -180 and 180),
 point extensions.geography(Point,4326) generated always as (
   extensions.st_setsrid(extensions.st_makepoint(longitude::double precision,latitude::double precision),4326)::extensions.geography
 ) stored,
 revision bigint not null default nextval('hh_access.property_pin_revision'),
 consent boolean not null default false,
 verified boolean not null default false
);
create index property_location_spatial on hh_access.property_location using gist(point) where consent and verified;
create index property_location_bounds on hh_access.property_location using gist((point::extensions.geometry)) where consent and verified;
alter table hh_access.property_location enable row level security;
revoke all on hh_access.property_location from public,anon,authenticated,service_role;

insert into hh_access.property_location(property_id,latitude,longitude)
select id,latitude,longitude from public.properties
where latitude is not null and longitude is not null;
update public.properties set latitude=null,longitude=null where latitude is not null or longitude is not null;
alter table public.properties add constraint property_legacy_location_empty check(latitude is null and longitude is null);

alter table public.colleges
 add constraint college_coordinates_paired check ((latitude is null)=(longitude is null)),
 add constraint college_coordinates_valid check(latitude is null or (latitude between -90 and 90 and longitude between -180 and 180)),
 add column location_verified boolean not null default false,
 add column location_point extensions.geography(Point,4326) generated always as (
  extensions.st_setsrid(extensions.st_makepoint(longitude::double precision,latitude::double precision),4326)::extensions.geography
 ) stored;
create index colleges_location_spatial on public.colleges using gist(location_point) where location_verified;
-- Existing catalog writes use column grants for reads and RLS for authority.
create function hh_access.college_location_guard() returns trigger language plpgsql set search_path='' as $$
begin
 if new.latitude is null then new.location_verified:=false; end if;
 if tg_op='UPDATE' and row(new.latitude,new.longitude,new.city_id,new.locality) is distinct from
 row(old.latitude,old.longitude,old.city_id,old.locality) then new.location_verified:=false; end if;
 if new.location_verified and not public.is_admin() then raise insufficient_privilege; end if;
 return new;
end $$;
revoke all on function hh_access.college_location_guard() from public,anon,authenticated,service_role;
create trigger college_location_guard before insert or update on public.colleges for each row execute function hh_access.college_location_guard();

create function public.published_property_pin(p_id uuid)
returns table(latitude numeric,longitude numeric)
language sql stable security definer set search_path='' as $$
 select g.latitude,g.longitude from hh_access.property_location g
 join public.properties p on p.id=g.property_id
 join public.profiles u on u.id=p.owner_id
 join public.cities c on c.id=p.city_id
 where g.property_id=p_id and g.consent and g.verified and p.status='approved'
 and p.is_verified and p.is_available and p.archived_at is null
 and u.is_active and u.deleted_at is null and c.is_active and public.property_has_available_room(p.id)
$$;
revoke all on function public.published_property_pin(uuid) from public,anon,authenticated,service_role;
grant execute on function public.published_property_pin(uuid) to anon,authenticated,service_role;
CREATE OR REPLACE VIEW public.public_property_listings
WITH (security_invoker = true)
AS
SELECT
    p.id,
    p.owner_id,
    p.city_id,
    p.nearby_college_id,
    p.title,
    p.slug,
    p.description,
    p.property_type,
    p.gender_policy,
    p.locality,
    p.address_line,
    p.postal_code,
    p.nearby_landmark,
    pin.latitude::numeric(9,6) as latitude,
    pin.longitude::numeric(9,6) as longitude,
    p.is_available,
    p.is_verified,
    p.published_at,
    c.name AS city_name,
    c.slug AS city_slug,
    c.state AS city_state,
    col.name AS college_name,
    col.short_name AS college_short_name,
    col.slug AS college_slug,
    pp.host_display_name,
    pp.avatar_url AS host_avatar_url,
    pp.is_verified_owner,
    rooms.starting_rent_inr,
    rooms.total_available_beds,
    rooms.available_room_count,
    img.cover_image_path
FROM public.properties p
LEFT JOIN LATERAL public.published_property_pin(p.id) pin ON true
JOIN public.cities c
    ON c.id = p.city_id
LEFT JOIN public.colleges col
    ON col.id = p.nearby_college_id
JOIN public.public_profiles pp
    ON pp.id = p.owner_id
JOIN LATERAL (
    SELECT
        pg_catalog.min(ro.monthly_rent_inr)::integer AS starting_rent_inr,
        pg_catalog.sum(ro.available_beds)::integer AS total_available_beds,
        pg_catalog.count(ro.id)::integer AS available_room_count
    FROM public.room_options ro
    WHERE ro.property_id = p.id
      AND ro.is_available = true
      AND ro.available_beds > 0
      AND ro.archived_at IS NULL
) rooms ON true
LEFT JOIN LATERAL (
    SELECT pi.storage_path AS cover_image_path
    FROM public.property_images pi
    WHERE pi.property_id = p.id
    ORDER BY pi.is_cover DESC, pi.sort_order ASC, pi.created_at ASC
    LIMIT 1
) img ON true
WHERE p.status = 'approved'
  AND p.is_available = true
  AND p.archived_at IS NULL
  AND public.property_has_available_room(p.id);

create function public.read_property_pin(p_id uuid)
returns table(latitude numeric,longitude numeric,consent boolean,verified boolean,revision bigint)
language plpgsql stable security definer set search_path='' as $$
begin
 if public.hh_session_active() is not true or not exists (
   select from public.properties where id=p_id and (owner_id=auth.uid() or public.is_admin())
 ) then raise insufficient_privilege; end if;
 return query select g.latitude,g.longitude,g.consent,g.verified,g.revision from hh_access.property_location g where g.property_id=p_id;
end $$;

create function public.save_property_pin(p_id uuid,p_lat numeric,p_lng numeric,p_consent boolean)
returns void language plpgsql security definer set search_path='' as $$
begin
 if public.hh_session_active() is not true then raise insufficient_privilege; end if;
 perform 1 from public.properties where id=p_id and owner_id=auth.uid() for update;
 if not found then raise insufficient_privilege; end if;
 if p_consent is null or (p_lat is null)<>(p_lng is null) or (p_lat is null and p_consent) then
   raise invalid_parameter_value;
 end if;
 if p_lat is null then delete from hh_access.property_location where property_id=p_id; return; end if;
 insert into hh_access.property_location as old(property_id,latitude,longitude,consent)
 values(p_id,p_lat,p_lng,p_consent)
 on conflict(property_id) do update set latitude=excluded.latitude,longitude=excluded.longitude,consent=excluded.consent,
 revision=nextval('hh_access.property_pin_revision'),verified=old.verified and old.latitude=excluded.latitude and old.longitude=excluded.longitude;
end $$;

create table hh_access.property_location_review (
 id bigint generated always as identity primary key,
 property_id uuid not null, actor_id uuid not null, verified boolean not null,
 created_at timestamptz not null default clock_timestamp()
);
alter table hh_access.property_location_review enable row level security;
revoke all on hh_access.property_location_review from public,anon,authenticated,service_role;

create function public.review_property_pin(p_id uuid,p_revision bigint,p_verified boolean)
returns void language plpgsql security definer set search_path='' as $$
begin
 if public.is_admin() is not true then raise insufficient_privilege; end if;
 perform 1 from public.properties where id=p_id for update;
 update hh_access.property_location set verified=p_verified where property_id=p_id and revision=p_revision;
 if not found then raise serialization_failure; end if;
 insert into hh_access.property_location_review(property_id,actor_id,verified) values(p_id,auth.uid(),p_verified);
end $$;

create function hh_access.invalidate_property_pin() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 update hh_access.property_location set verified=false,revision=nextval('hh_access.property_pin_revision') where property_id=new.id;
 return null;
end $$;
revoke all on function hh_access.invalidate_property_pin() from public,anon,authenticated,service_role;
create trigger invalidate_property_pin after update on public.properties for each row
when(row(old.address_line,old.locality,old.city_id,old.nearby_college_id,old.postal_code,old.nearby_landmark,old.owner_id)
 is distinct from row(new.address_line,new.locality,new.city_id,new.nearby_college_id,new.postal_code,new.nearby_landmark,new.owner_id))
execute function hh_access.invalidate_property_pin();

create function public.geo_listing_search(p_room_type text,p_min_rent integer,p_max_rent integer,p_amenities uuid[],
 p_college text,p_radius integer,p_south numeric default null,p_west numeric default null,p_north numeric default null,p_east numeric default null)
returns setof public.public_property_listings
language plpgsql stable security definer set search_path='' as $$
declare origin extensions.geography;
begin
 if p_radius is not null and (p_radius not in (1,3,5) or p_college is null) then raise invalid_parameter_value; end if;
 if num_nonnulls(p_south,p_west,p_north,p_east) not in (0,4)
   or (p_south is not null and not (
     p_south between -90 and 90 and p_north between -90 and 90 and p_south<p_north
     and p_west between -180 and 180 and p_east between -180 and 180 and p_west<p_east
   )) then raise invalid_parameter_value; end if;
 if p_radius is not null then
 select c.location_point into origin from public.colleges c
 join public.cities city on city.id=c.city_id
 where (c.slug=p_college or c.id::text=p_college) and c.is_active and city.is_active and c.location_verified;
 if origin is null then raise no_data_found; end if;
 end if;
 -- A spatial candidate cannot enter this result unless the public view exposes its pin.
 return query select s.* from public.search_available_listings(p_room_type,p_min_rent,p_max_rent,p_amenities) s
 join hh_access.property_location g on g.property_id=s.id
 where g.verified and g.consent and s.latitude is not null
 and (p_radius is null or extensions.st_dwithin(g.point,origin,p_radius*1000))
 and (p_south is null or g.point::extensions.geometry OPERATOR(extensions.&&)
      extensions.st_makeenvelope(p_west,p_south,p_east,p_north,4326));
end $$;
revoke all on function public.geo_listing_search(text,integer,integer,uuid[],text,integer,numeric,numeric,numeric,numeric) from public,anon,authenticated,service_role;
grant execute on function public.geo_listing_search(text,integer,integer,uuid[],text,integer,numeric,numeric,numeric,numeric) to anon;

create function public.public_college_distance(p_id uuid,p_college text default null)
returns double precision language sql stable security definer set search_path='' as $$
 select extensions.st_distance(g.point,c.location_point)/1000
 from public.published_property_pin(p_id) pin
 join hh_access.property_location g on g.property_id=p_id
 join public.properties p on p.id=p_id
 join public.colleges c on (p_college is null and c.id=p.nearby_college_id) or
   (p_college is not null and (c.id::text=p_college or c.slug=p_college))
 join public.cities city on city.id=c.city_id
 where c.is_active and city.is_active and c.location_verified
$$;
revoke all on function public.public_college_distance(uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.public_college_distance(uuid,text) to anon,authenticated;

create table hh_access.geocode_budget (
 bucket text primary key, start_at timestamptz not null, used integer not null
);
alter table hh_access.geocode_budget enable row level security;
revoke all on hh_access.geocode_budget from public,anon,authenticated,service_role;
create function public.reserve_geocode()
returns boolean language plpgsql security definer set search_path='' as $$
declare t timestamptz:=clock_timestamp();
begin
 if public.hh_session_active() is not true or not exists (
  select from public.profiles where id=auth.uid() and role in ('owner','admin') and is_active and deleted_at is null
 ) then raise insufficient_privilege; end if;
 perform pg_advisory_xact_lock(4125025);
 insert into hh_access.geocode_budget values
 ('second',date_trunc('second',t),0),('day',date_trunc('day',t at time zone 'UTC') at time zone 'UTC',0),
 ('user:'||auth.uid(),date_trunc('minute',t),0)
 on conflict(bucket) do update set start_at=excluded.start_at, used=0 where geocode_budget.start_at<>excluded.start_at;
 if exists(select from hh_access.geocode_budget where (bucket='second' and used>=2) or
 (bucket='day' and used>=600) or (bucket='user:'||auth.uid() and used>=12)) then return false; end if;
 update hh_access.geocode_budget set used=used+1 where bucket in ('second','day','user:'||auth.uid());
 return true;
end $$;
revoke all on function public.read_property_pin(uuid) from public,anon,authenticated,service_role;
grant execute on function public.read_property_pin(uuid) to authenticated;
revoke all on function public.save_property_pin(uuid,numeric,numeric,boolean) from public,anon,authenticated,service_role;
grant execute on function public.save_property_pin(uuid,numeric,numeric,boolean) to authenticated;
revoke all on function public.review_property_pin(uuid,bigint,boolean) from public,anon,authenticated,service_role;
grant execute on function public.review_property_pin(uuid,bigint,boolean) to authenticated;
revoke all on function public.reserve_geocode() from public,anon,authenticated,service_role;
grant execute on function public.reserve_geocode() to authenticated;
commit;
