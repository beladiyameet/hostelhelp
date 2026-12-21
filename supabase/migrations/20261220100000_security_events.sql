begin;
create function hh_access.event_spec(kind text) returns jsonb
language sql immutable set search_path='' as $fn$
  select $catalog$
{
    "auth.login_succeeded": {"sev":"INFO","actor":"self","target":"account","meta":{},"out":"SUCCESS","source":"server"},
    "auth.email_verified": {"sev":"INFO","actor":"self","target":"account","meta":{},"out":"SUCCESS","source":"server"},
    "auth.recovery_verified": {"sev":"INFO","actor":"self","target":"account","meta":{},"out":"SUCCESS","source":"server"},
    "auth.password_changed": {"sev":"HIGH","actor":"self","target":"account","meta":{},"out":"SUCCESS","source":"server"},
    "auth.login_failed": {"sev":"LOW","actor":"none","target":null,"meta":{},"out":"FAILURE","source":"server"},
    "auth.registration_requested": {"sev":"INFO","actor":"none","target":null,"meta":{},"out":"SUCCESS","source":"server"},
    "auth.password_reset_requested": {"sev":"INFO","actor":"none","target":null,"meta":{},"out":"SUCCESS","source":"server"},
    "auth.operation_unconfirmed": {"sev":"MEDIUM","actor":"optional","target":null,"meta":{"operation":"login registration verification recovery reset password"},"out":"UNKNOWN","source":"server"},
    "auth.operation_failed": {"sev":"LOW","actor":"optional","target":null,"meta":{"operation":"registration verification recovery reset password"},"out":"FAILURE","source":"server"},
    "auth.logout_succeeded": {"sev":"INFO","actor":"none","target":null,"meta":{"provider_result":"confirmed failed unknown"},"out":"SUCCESS","source":"server"},
    "auth.logout_failed": {"sev":"MEDIUM","actor":"none","target":null,"meta":{"provider_result":"confirmed failed unknown"},"out":"FAILURE","source":"server"},
    "access.suspended_denied": {"sev":"MEDIUM","actor":"known","target":null,"meta":{"surface":"protected admin login role"},"out":"DENIED","source":"server"},
    "access.role_denied": {"sev":"MEDIUM","actor":"known","target":null,"meta":{"surface":"protected admin login role"},"out":"DENIED","source":"server"},
    "admin.auth_sync": {"sev":"HIGH","actor":"admin","target":"account","meta":{"operation":"ban unban"},"out":"SUCCESS FAILURE UNKNOWN","source":"server"},
    "admin.operation_failed": {"sev":"MEDIUM","actor":"admin","target":"account","meta":{"operation":"suspend reinstate"},"out":"FAILURE","source":"server"},
    "admin.user_reinstated": {"sev":"HIGH","actor":"admin","target":"account","meta":{"active":true},"out":"SUCCESS","source":"db"},
    "admin.owner_verified": {"sev":"MEDIUM","actor":"admin","target":"profile","meta":{"verified":true},"out":"SUCCESS","source":"db"},
    "admin.user_suspended": {"sev":"HIGH","actor":"admin","target":"account","meta":{"active":false},"out":"SUCCESS","source":"db"},
    "admin.owner_unverified": {"sev":"MEDIUM","actor":"admin","target":"profile","meta":{"verified":false},"out":"SUCCESS","source":"db"},
    "property.approved": {"sev":"HIGH","actor":"admin","target":"property","meta":{"from":"pending approved rejected changes_requested suspended","to":"approved","verification_id":"uuid"},"out":"SUCCESS","source":"db"},
    "property.rejected": {"sev":"HIGH","actor":"admin","target":"property","meta":{"from":"pending approved rejected changes_requested suspended","to":"rejected","verification_id":"uuid"},"out":"SUCCESS","source":"db"},
    "property.changes_requested": {"sev":"HIGH","actor":"admin","target":"property","meta":{"from":"pending approved rejected changes_requested suspended","to":"changes_requested","verification_id":"uuid"},"out":"SUCCESS","source":"db"},
    "property.suspended": {"sev":"HIGH","actor":"admin","target":"property","meta":{"from":"pending approved rejected changes_requested suspended draft","to":"suspended","verification_id":"optional_uuid"},"out":"SUCCESS","source":"db"},
    "property.paused": {"sev":"MEDIUM","actor":"admin","target":"property","meta":{"active":false},"out":"SUCCESS","source":"db"},
    "property.resumed": {"sev":"MEDIUM","actor":"admin","target":"property","meta":{"active":true},"out":"SUCCESS","source":"db"},
    "property.archived": {"sev":"MEDIUM","actor":"admin","target":"property","meta":{"active":false},"out":"SUCCESS","source":"db"},
    "property.restored": {"sev":"MEDIUM","actor":"admin","target":"property","meta":{"active":true},"out":"SUCCESS","source":"db"},
    "report.status_changed": {"sev":"MEDIUM","actor":"admin","target":"report","meta":{"from":"open under_review resolved dismissed","to":"open under_review resolved dismissed"},"out":"SUCCESS","source":"db"},
    "report.notes_changed": {"sev":"MEDIUM","actor":"admin","target":"report","meta":{"fields_changed":true},"out":"SUCCESS","source":"db"},
    "support.status_changed": {"sev":"MEDIUM","actor":"admin","target":"ticket","meta":{"from":"open in_progress resolved","to":"open in_progress resolved"},"out":"SUCCESS","source":"db"},
    "support.reopened": {"sev":"INFO","actor":"sender","target":"ticket","meta":{"from":"resolved","to":"open"},"out":"SUCCESS","source":"db"},
    "catalog.city_created": {"sev":"LOW","actor":"admin","target":"city","meta":{"active":"boolean","fields_changed":true},"out":"SUCCESS","source":"db"},
    "catalog.city_updated": {"sev":"LOW","actor":"admin","target":"city","meta":{"active":"boolean","fields_changed":true},"out":"SUCCESS","source":"db"},
    "catalog.city_deleted": {"sev":"LOW","actor":"admin","target":"city","meta":{"active":"boolean","fields_changed":true},"out":"SUCCESS","source":"db"},
    "catalog.college_created": {"sev":"LOW","actor":"admin","target":"college","meta":{"active":"boolean","fields_changed":true},"out":"SUCCESS","source":"db"},
    "catalog.college_updated": {"sev":"LOW","actor":"admin","target":"college","meta":{"active":"boolean","fields_changed":true},"out":"SUCCESS","source":"db"},
    "catalog.college_deleted": {"sev":"LOW","actor":"admin","target":"college","meta":{"active":"boolean","fields_changed":true},"out":"SUCCESS","source":"db"},
    "catalog.amenity_created": {"sev":"LOW","actor":"admin","target":"amenity","meta":{"active":"boolean","fields_changed":true},"out":"SUCCESS","source":"db"},
    "catalog.amenity_updated": {"sev":"LOW","actor":"admin","target":"amenity","meta":{"active":"boolean","fields_changed":true},"out":"SUCCESS","source":"db"},
    "catalog.amenity_deleted": {"sev":"LOW","actor":"admin","target":"amenity","meta":{"active":"boolean","fields_changed":true},"out":"SUCCESS","source":"db"}
}
$catalog$::jsonb -> kind
$fn$;
revoke all on function hh_access.event_spec(text) from public,anon,authenticated,service_role;

create table hh_access.security_events (
  id uuid primary key default gen_random_uuid(),
  event_type text not null,
  category text generated always as (split_part(event_type,'.',1)) stored,
  severity text not null check (severity in ('INFO','LOW','MEDIUM','HIGH','CRITICAL')),
  outcome text not null check (outcome in ('SUCCESS','FAILURE','DENIED','UNKNOWN')),
  actor_id uuid, actor_role text check (actor_role in ('admin','owner','seeker')),
  target_type text, target_id uuid,
  correlation_id uuid not null default gen_random_uuid(),
  reason_code text generated always as (case outcome when 'DENIED' then 'access_denied'
    when 'UNKNOWN' then 'unconfirmed' when 'FAILURE' then 'operation_failed' end) stored,
  metadata jsonb not null default '{}',
  created_at timestamptz not null default clock_timestamp(),
  account_event_id bigint unique,
  -- xmin can be a subtransaction ID under savepoints. Use the top-level transaction.
  review_transaction xid8,
  -- Match only the reviewed row version, never another transition in the same transaction.
  review_version tid,
  check ((target_type is null) = (target_id is null)),
  check ((account_event_id is not null) = (event_type in ('admin.user_suspended','admin.user_reinstated')))
);
alter table hh_access.security_events enable row level security;
revoke all on hh_access.security_events from public,anon,authenticated,service_role;
create index security_cursor on hh_access.security_events(created_at desc,id desc);
create index security_actor on hh_access.security_events(actor_id,created_at desc);
create index security_target on hh_access.security_events(target_type,target_id,created_at desc);
create index security_operation on hh_access.security_events(correlation_id);

create function hh_access.validate_event() returns trigger language plpgsql set search_path='' as $$
declare
  spec jsonb := hh_access.event_spec(new.event_type);
  m jsonb := new.metadata;
  k text;
  rule jsonb;
begin
  if spec is null or not (new.outcome = any(string_to_array(spec->>'out',' ')))
    or new.target_type is distinct from (spec->>'target')
    or (spec->>'actor'='none' and new.actor_id is not null)
    or (spec->>'actor' in ('admin','self','known','sender') and new.actor_id is null)
    or (spec->>'actor'='self' and new.target_id is distinct from new.actor_id)
    or (spec->>'actor'='admin' and new.actor_role is distinct from 'admin')
    or (spec->>'actor'='sender' and coalesce(new.actor_role,'') not in ('owner','seeker'))
    or (new.actor_id is null and new.actor_role is not null)
    or jsonb_typeof(m)<>'object' or octet_length(m::text)>1024
    or m->>'from'=m->>'to'
  then raise exception 'Invalid security event' using errcode='22023'; end if;
  new.severity := spec->>'sev';
  if (select count(*) from jsonb_object_keys(m))>5
    or exists(select from jsonb_object_keys(m) f where not ((spec->'meta') ? f))
  then raise exception 'Invalid event keys' using errcode='22023'; end if;
  for k,rule in select * from jsonb_each(spec->'meta') loop
    if not (m ? k) and rule='"optional_uuid"' then continue; end if;
    if (case when jsonb_typeof(rule)='boolean' then m->k=rule
      when rule='"boolean"' then jsonb_typeof(m->k)='boolean'
      when rule in ('"uuid"','"optional_uuid"') then
        m->>k ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      else jsonb_typeof(m->k)='string' and length(m->>k)<=48 and
        m->>k=any(string_to_array(spec->'meta'->>k,' ')) end) is not true
    then raise exception 'Invalid event value' using errcode='22023'; end if;
  end loop;
  return new;
end $$;
revoke all on function hh_access.validate_event() from public,anon,authenticated,service_role;
create trigger validate_event before insert on hh_access.security_events
for each row execute function hh_access.validate_event();

create function public.record_security_event(p_id uuid,p_kind text,p_result text,p_actor uuid,
  p_target uuid,p_operation uuid,p_meta jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare
  spec jsonb := hh_access.event_spec(p_kind);
  snapshot text;
begin
  if spec->>'source' is distinct from 'server' then raise invalid_parameter_value; end if;
  if p_actor is not null then
    select role into snapshot from public.profiles where id=p_actor
      and (p_kind not like 'admin.%' or (is_active and deleted_at is null));
    if snapshot is null then raise invalid_parameter_value; end if;
  end if;
  insert into hh_access.security_events(id,event_type,outcome,actor_id,actor_role,target_type,target_id,correlation_id,metadata)
    values(p_id,p_kind,p_result,p_actor,snapshot,spec->>'target',p_target,p_operation,p_meta)
    on conflict(id) do nothing;
  if not found and not exists(select from hh_access.security_events where id=p_id and event_type=p_kind
    and outcome=p_result and actor_id is not distinct from p_actor and target_id is not distinct from p_target
    and correlation_id=p_operation and metadata=p_meta)
  then raise exception 'Conflicting event' using errcode='23505'; end if;
end $$;
revoke all on function public.record_security_event(uuid,text,text,uuid,uuid,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.record_security_event(uuid,text,text,uuid,uuid,uuid,jsonb) to service_role;

create function public.security_history(p_limit integer default 25,
  p_start timestamptz default now()-interval '30 days', p_end timestamptz default now(),
  p_before timestamptz default null,p_id uuid default null)
returns table(id uuid,created_at timestamptz,event_type text,category text,severity text,outcome text,
  actor_hint text,actor_role text,target_type text,target_hint text,operation_hint text,reason_code text)
language plpgsql stable security definer set search_path='' set timezone='UTC' as $$
begin
  if auth.role() is distinct from 'authenticated' or public.is_admin() is not true
    or public.hh_session_active() is not true then raise insufficient_privilege; end if;
  if p_limit is null or p_limit not between 1 and 100 or p_start is null or p_end is null
    or not isfinite(p_start) or not isfinite(p_end) or p_start>=p_end or p_end-p_start>interval '366 days'
    or (p_before is null)<>(p_id is null) or p_before not between p_start and p_end
  then raise invalid_parameter_value; end if;
  return query select e.id,e.created_at,e.event_type,e.category,e.severity,e.outcome,
    left(e.actor_id::text,8),e.actor_role,e.target_type,left(e.target_id::text,8),
    left(e.correlation_id::text,8),e.reason_code
  from hh_access.security_events e where e.created_at>=p_start and e.created_at<p_end
    and (p_before is null or (e.created_at,e.id)<(p_before,p_id))
  order by e.created_at desc,e.id desc limit p_limit;
end $$;
revoke all on function public.security_history(integer,timestamptz,timestamptz,timestamptz,uuid) from public,anon,authenticated,service_role;
grant execute on function public.security_history(integer,timestamptz,timestamptz,timestamptz,uuid) to authenticated;

create function hh_access.capture_transition() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  actor uuid := auth.uid();
  who text;
  kind text;
  target uuid;
  source_id bigint;
  reviewed_version tid;
  m jsonb;
  entity text;
begin
  -- Maintenance outside the authenticated application has no user attribution.
  if auth.role() is distinct from 'authenticated' then
    if current_setting('role') in ('anon','authenticated') then raise insufficient_privilege; end if;
    return null;
  end if;
  if actor is null then raise insufficient_privilege; end if;
  if tg_table_name='support_tickets' then
    if old.status=new.status then return null; end if;
    if new.sender_id=actor and old.status='resolved' and new.status='open' then
      kind := 'support.reopened';
    end if;
  end if;
  if tg_table_name='properties' then
    if old.owner_id=actor and public.is_admin() is not true then return null; end if;
    if (old.archived_at is null)<>(new.archived_at is null) then
      kind := case when new.archived_at is null then 'property.restored' else 'property.archived' end;
      m := jsonb_build_object('active',new.archived_at is null);
    elsif new.status='suspended' and old.status<>new.status then
      -- A paired review has already written this exact suspension in this transaction.
      if exists(select from hh_access.security_events e where e.target_type='property'
        and e.target_id=new.id and e.actor_id=actor and e.event_type='property.suspended'
        and e.metadata ? 'verification_id' and e.review_transaction=pg_current_xact_id() and e.review_version=old.ctid)
      then return null; end if;
      kind := 'property.suspended';
      m := jsonb_build_object('from',old.status,'to',new.status);
    elsif old.is_available<>new.is_available then
      kind := case when new.is_available then 'property.resumed' else 'property.paused' end;
      m := jsonb_build_object('active',new.is_available);
    else return null;
    end if;
  end if;
  select role into who from public.profiles where id=actor;
  if kind is distinct from 'support.reopened' and public.is_admin() is not true then
    raise insufficient_privilege;
  end if;
  if tg_table_name='account_events' then
    if new.actor_id is distinct from actor then raise insufficient_privilege; end if;
    kind := case when new.active then 'admin.user_reinstated' else 'admin.user_suspended' end;
    source_id := new.id;
    target := new.account_id;
    m := jsonb_build_object('active',new.active);
  elsif tg_table_name='profiles' then
    kind := case when new.is_verified_owner then 'admin.owner_verified' else 'admin.owner_unverified' end;
    m := jsonb_build_object('verified',new.is_verified_owner);
  elsif tg_table_name='verification_records' then
    kind := 'property.'||new.decision;
    target := new.property_id;
    if new.decision='suspended' then
      select p.ctid into reviewed_version from public.properties p where p.id=target;
    end if;
    m := jsonb_build_object('from',old.decision,'to',new.decision,'verification_id',new.id);
  elsif tg_table_name in ('reports','support_tickets') then
    if old.status<>new.status then
      kind := coalesce(kind,case when tg_table_name='reports' then 'report.status_changed' else 'support.status_changed' end);
      m := jsonb_build_object('from',old.status,'to',new.status);
    elsif tg_table_name='reports' then
      kind := 'report.notes_changed';
      m := jsonb_build_object('fields_changed',true);
    end if;
  elsif tg_table_name in ('cities','colleges','amenities') then
    if tg_op='UPDATE' and to_jsonb(old)-'updated_at'=to_jsonb(new)-'updated_at' then return null; end if;
    entity := case tg_table_name when 'cities' then 'city' when 'colleges' then 'college' else 'amenity' end;
    kind := 'catalog.'||entity||case tg_op when 'INSERT' then '_created' when 'DELETE' then '_deleted' else '_updated' end;
    m := jsonb_build_object('active',coalesce(new.is_active,old.is_active),'fields_changed',true);
  end if;
  if target is null then target := coalesce(new.id,old.id); end if;
  insert into hh_access.security_events(event_type,outcome,actor_id,actor_role,target_type,target_id,metadata,account_event_id,review_transaction,review_version)
    values(kind,'SUCCESS',actor,who,hh_access.event_spec(kind)->>'target',target,m,source_id,
      case when tg_table_name='verification_records' then pg_current_xact_id() end,reviewed_version);
  return null;
end $$;
revoke all on function hh_access.capture_transition() from public,anon,authenticated,service_role;
create trigger audit_transition after insert on hh_access.account_events for each row
  execute function hh_access.capture_transition();
create trigger audit_transition after update on public.profiles for each row when (old.is_verified_owner is distinct from new.is_verified_owner)
  execute function hh_access.capture_transition();
create trigger audit_transition after update on public.verification_records for each row when (old.decision<>new.decision)
  execute function hh_access.capture_transition();
create trigger audit_transition after update on public.properties for each row
  execute function hh_access.capture_transition();
create trigger audit_transition after update on public.reports for each row when (old.status<>new.status or old.resolution_notes is distinct from new.resolution_notes)
  execute function hh_access.capture_transition();
create trigger audit_transition after update on public.support_tickets for each row
  execute function hh_access.capture_transition();
create trigger audit_transition after insert or update or delete on public.cities for each row
  execute function hh_access.capture_transition();
create trigger audit_transition after insert or update or delete on public.colleges for each row
  execute function hh_access.capture_transition();
create trigger audit_transition after insert or update or delete on public.amenities for each row
  execute function hh_access.capture_transition();
commit;
