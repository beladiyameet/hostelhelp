begin;

-- Only the cookie-free discovery client calls this function. PostgREST applies
-- the remaining view filters, exact count, ordering and range to its result.
create function public.search_available_listings(
  p_room_type text,
  p_min_rent integer,
  p_max_rent integer,
  p_amenities uuid[]
) returns setof public.public_property_listings
language sql stable security invoker
set search_path = ''
as $$
  select listing.*
  from public.public_property_listings as listing
  where (
    (p_room_type is null and p_min_rent is null and p_max_rent is null)
    or exists (
      select 1 from public.room_options as room
      where room.property_id = listing.id
        and room.is_available and room.available_beds > 0
        and room.archived_at is null
        and (p_room_type is null or room.room_type = p_room_type)
        and (p_min_rent is null or room.monthly_rent_inr >= p_min_rent)
        and (p_max_rent is null or room.monthly_rent_inr <= p_max_rent)
    )
  )
  and not exists (
    select 1 from pg_catalog.unnest(p_amenities) as required(amenity_id)
    where not exists (
      select 1 from public.property_amenities as pa
      where pa.property_id = listing.id and pa.amenity_id = required.amenity_id
    )
  );
$$;

revoke all on function public.search_available_listings(text, integer, integer, uuid[])
  from public, authenticated, service_role;
grant execute on function public.search_available_listings(text, integer, integer, uuid[]) to anon;

commit;
