begin;
-- Keep status history outside exposed schemas. No existing listing is rewritten.
create schema hh_access;
revoke all on schema hh_access from public, anon, authenticated;
create table hh_access.account_events (
  id bigint generated always as identity primary key,
  account_id uuid not null, actor_id uuid not null, active boolean not null,
  reason text, occurred_at timestamptz not null default clock_timestamp(),
  check (active or (reason is not null and length(btrim(reason)) between 5 and 500))
);
create index account_events_latest on hh_access.account_events(account_id,id desc);
alter table hh_access.account_events enable row level security;
revoke all on hh_access.account_events from public, anon, authenticated;

-- A refreshed token keeps its original session ID. Compare session creation, not token iat.
create function public.hh_access_status() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare enabled boolean; last_change timestamptz;
begin
  select p.is_active into enabled from public.profiles p
    where p.id=auth.uid() and p.deleted_at is null;
  if enabled is null then return jsonb_build_object('state','denied'); end if;
  select occurred_at into last_change from hh_access.account_events
    where account_id=auth.uid() order by id desc limit 1;
  if not enabled then
    return jsonb_build_object('state','suspended','since',last_change);
  end if;
  if last_change is not null and not exists (
    select 1 from auth.sessions s where s.user_id=auth.uid()
      and s.id=nullif(auth.jwt()->>'session_id','')::uuid and s.created_at > last_change
  ) then return jsonb_build_object('state','reauth'); end if;
  return jsonb_build_object('state','active');
end $$;
revoke all on function public.hh_access_status() from public, anon;
grant execute on function public.hh_access_status() to authenticated;

create function public.hh_session_active() returns boolean
language sql stable security definer set search_path='' as $$
  select auth.role()='authenticated' and public.hh_access_status()->>'state'='active'
$$;
revoke all on function public.hh_session_active() from public,anon;
grant execute on function public.hh_session_active() to authenticated;

-- Restrictive policies intersect the original row/column and participant checks.
do $$
declare rel text;
begin
  foreach rel in array array['profiles','public_profiles','properties','room_options',
    'property_images','property_amenities','favourites','inquiries','conversations',
    'messages','verification_records','reports','notifications','support_tickets','support_messages']
  loop
    execute format('create policy hh_require_active on public.%I as restrictive for all to authenticated
      using ((select public.hh_session_active())) with check ((select public.hh_session_active()))',rel);
  end loop;
end $$;
create policy hh_require_active on storage.objects as restrictive for all to authenticated
  using (bucket_id not in ('property-images','verification-evidence','avatars') or (select public.hh_session_active()))
  with check (bucket_id not in ('property-images','verification-evidence','avatars') or (select public.hh_session_active()));

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT COALESCE(auth.role(), '') = 'authenticated'
       AND public.hh_session_active()
       AND EXISTS (
           SELECT 1
           FROM public.profiles p
           WHERE p.id = auth.uid()
             AND p.role = 'admin'
             AND p.is_active = true
             AND p.deleted_at IS NULL
       );
$$;
CREATE OR REPLACE FUNCTION public.property_has_available_room(p_property_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT p_property_id IS NOT NULL
       AND EXISTS (
           SELECT 1
           FROM public.properties p
           JOIN public.profiles owner ON owner.id = p.owner_id
           WHERE p.id = p_property_id AND owner.is_active AND owner.deleted_at IS NULL
             AND p.status = 'approved'
             AND p.is_available = true
             AND p.archived_at IS NULL
       )
       AND EXISTS (
           SELECT 1
           FROM public.room_options ro
           WHERE ro.property_id = p_property_id
             AND ro.is_available = true
             AND ro.available_beds > 0
             AND ro.archived_at IS NULL
       );
$$;

-- Keep the original authorization, last-admin and self checks behind an audited entry point.
alter function public.admin_set_account_active(uuid,boolean) set schema hh_access;
revoke all on function hh_access.admin_set_account_active(uuid,boolean) from public,anon,authenticated;
create function public.admin_set_account_active(p_target_user_id uuid,p_is_active boolean,
  p_reason text default null,p_confirmed boolean default false)
returns table(user_id uuid, role text, is_active boolean, is_verified_owner boolean, updated_at timestamptz)
language plpgsql security definer set search_path='' as $$
declare previous boolean;
begin
  if not public.is_admin() then raise exception 'Administrator required' using errcode='42501'; end if;
  perform pg_advisory_xact_lock(192,201);
  if not public.is_admin() then raise exception 'Administrator required' using errcode='42501'; end if;
  if not p_is_active and (p_confirmed is not true or p_reason is null or length(btrim(p_reason)) not between 5 and 500)
  then raise exception 'Confirm suspension and supply a reason' using errcode='22023'; end if;
  select p.is_active into previous from public.profiles p where p.id=p_target_user_id for update;
  return query select * from hh_access.admin_set_account_active(p_target_user_id,p_is_active);
  if previous is distinct from p_is_active then
    insert into hh_access.account_events(account_id,actor_id,active,reason)
      values(p_target_user_id,auth.uid(),p_is_active,case when not p_is_active then btrim(p_reason) end);
  end if;
end $$;
revoke all on function public.admin_set_account_active(uuid,boolean,text,boolean) from public,anon;
grant execute on function public.admin_set_account_active(uuid,boolean,text,boolean) to authenticated;

-- Existing definer RPCs bypass RLS internally, so apply the same session boundary first.
alter function public.create_support_ticket(text,text,text) set schema hh_access;
alter function public.mark_conversation_messages_read(uuid) set schema hh_access;
revoke all on function hh_access.create_support_ticket(text,text,text), hh_access.mark_conversation_messages_read(uuid) from public,anon,authenticated;
create function public.create_support_ticket(p_category text,p_subject text,p_message text)
returns uuid language plpgsql security definer set search_path='' as $$
begin
  if public.hh_session_active() is not true then raise exception 'Active session required' using errcode='42501'; end if;
  return hh_access.create_support_ticket(p_category,p_subject,p_message);
end $$;
create function public.mark_conversation_messages_read(p_conversation_id uuid)
returns integer language plpgsql security definer set search_path='' as $$
begin
  if public.hh_session_active() is not true then raise exception 'Active session required' using errcode='42501'; end if;
  return hh_access.mark_conversation_messages_read(p_conversation_id);
end $$;
revoke all on function public.create_support_ticket(text,text,text),public.mark_conversation_messages_read(uuid) from public,anon;
grant execute on function public.create_support_ticket(text,text,text),public.mark_conversation_messages_read(uuid) to authenticated;
commit;
