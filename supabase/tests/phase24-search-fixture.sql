-- Test-only fixture for tests/discovery-filter.integration.test.ts.
-- Run once via psql on a fresh disposable stack after migrations and catalog seed.
\set ON_ERROR_STOP on
begin;
do $$begin
  if exists(select from auth.users) or exists(select from public.properties)
    or not exists(select from public.cities where slug='surat') then
    raise exception 'Requires empty disposable stack with catalog seed';
  end if;
end$$;

insert into auth.users(id,email,raw_user_meta_data) values
('a2400000-0000-4000-8000-000000000001','fixture24@example.invalid','{"role":"owner","full_name":"Test Owner","display_name":"Test Owner"}');

create function pg_temp.stay(n integer) returns uuid language sql immutable as $$
  select ('c2400000-0000-4000-8000-' || lpad(n::text,12,'0'))::uuid
$$;

insert into public.properties(id,owner_id,city_id,title,slug,description,property_type,gender_policy,
  locality,address_line,status,is_verified,is_available,published_at,archived_at)
select pg_temp.stay(i),'a2400000-0000-4000-8000-000000000001',c.id,
  'Residence '||i,'qa24-'||i,'Disposable test residence for discovery','hostel','co_ed',
  case when i=1001 then 'Adajan' else 'Vesu' end,'Test Street',
  case i when 1004 then 'draft' when 1005 then 'suspended' else 'approved' end,
  i not in (1004,1005),i<>1006,'2026-01-01',case when i=1006 then now() end
from generate_series(1,1008) i join public.cities c on c.slug=case when i<=1001 then 'surat' else 'anand' end;

insert into public.room_options(property_id,label,room_type,sharing_capacity,monthly_rent_inr,available_beds,is_available)
select pg_temp.stay(i),'Base room','twin_sharing',2,
  case i when 1000 then 4001 when 1001 then 4002 when 1003 then 8000 else 4000 end,
  case when i=1007 then 0 else 1 end,i<>1007 from generate_series(1,1008) i where i<>1006;
insert into public.room_options(property_id,label,room_type,sharing_capacity,monthly_rent_inr) values
(pg_temp.stay(1002),'Duplicate room','twin_sharing',2,4000),
(pg_temp.stay(1003),'Cheaper single','single',1,4000);

-- With property IDs ordered, the last pair spans source rows 1,000 and 1,001.
insert into public.property_amenities(property_id,amenity_id)
select pg_temp.stay(i),a.id from generate_series(1,1001) i cross join public.amenities a
where (i<=999 and a.slug='air-conditioning')
   or (i=1001 and a.slug in ('air-conditioning','attached-bathroom'));

-- A separate page with enough related metadata to exercise the API cap.
insert into public.room_options(property_id,label,room_type,sharing_capacity,monthly_rent_inr)
select pg_temp.stay(1008),'Extra '||i,'single',1,9000 from generate_series(1,1000) i;
insert into public.property_images(property_id,storage_path,sort_order)
select pg_temp.stay(1008),'a2400000-0000-4000-8000-000000000001/'||pg_temp.stay(1008)||'/'||i||'.jpg',i
from generate_series(1,1001) i;
insert into public.amenities(name,slug) select 'Test amenity '||i,'qa24-'||i from generate_series(1,84) i;
insert into public.property_amenities(property_id,amenity_id)
select pg_temp.stay(i),a.id from generate_series(1,12) i cross join public.amenities a where a.slug like 'qa24-%';
commit;
