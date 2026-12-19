-- Require the same live eligibility as public discovery at the point of insertion.
-- No change to participant access for existing inquiry history.
begin;
create policy hh_inquiries_available_listing on public.inquiries
  as restrictive for insert to authenticated
  with check (public.property_has_available_room(property_id));
commit;
