begin;
create or replace function hh_access.event_spec(kind text) returns jsonb
language sql immutable set search_path='' as $$
select $catalog$
{"auth.login_succeeded":{"sev":"INFO","actor":"self","target":"account","meta":{},"out":"SUCCESS","source":"server"},"auth.email_verified":{"sev":"INFO","actor":"self","target":"account","meta":{},"out":"SUCCESS","source":"server"},"auth.recovery_verified":{"sev":"INFO","actor":"self","target":"account","meta":{},"out":"SUCCESS","source":"server"},"auth.password_changed":{"sev":"HIGH","actor":"self","target":"account","meta":{},"out":"SUCCESS","source":"server"},"auth.login_failed":{"sev":"LOW","actor":"none","target":null,"meta":{},"out":"FAILURE","source":"server"},"auth.registration_requested":{"sev":"INFO","actor":"none","target":null,"meta":{},"out":"SUCCESS","source":"server"},"auth.password_reset_requested":{"sev":"INFO","actor":"none","target":null,"meta":{},"out":"SUCCESS","source":"server"},"auth.operation_unconfirmed":{"sev":"MEDIUM","actor":"optional","target":null,"meta":{"operation":"login registration verification recovery reset password"},"out":"UNKNOWN","source":"server"},"auth.operation_failed":{"sev":"LOW","actor":"optional","target":null,"meta":{"operation":"registration verification recovery reset password"},"out":"FAILURE","source":"server"},"auth.logout_succeeded":{"sev":"INFO","actor":"none","target":null,"meta":{"provider_result":"confirmed failed unknown"},"out":"SUCCESS","source":"server"},"auth.logout_failed":{"sev":"MEDIUM","actor":"none","target":null,"meta":{"provider_result":"confirmed failed unknown"},"out":"FAILURE","source":"server"},"access.suspended_denied":{"sev":"MEDIUM","actor":"known","target":null,"meta":{"surface":"protected admin login role"},"out":"DENIED","source":"server"},"access.role_denied":{"sev":"MEDIUM","actor":"known","target":null,"meta":{"surface":"protected admin login role"},"out":"DENIED","source":"server"},"admin.auth_sync":{"sev":"HIGH","actor":"admin","target":"account","meta":{"operation":"ban unban"},"out":"SUCCESS FAILURE UNKNOWN","source":"server"},"admin.operation_failed":{"sev":"MEDIUM","actor":"admin","target":"account","meta":{"operation":"suspend reinstate"},"out":"FAILURE","source":"server"},"admin.user_reinstated":{"sev":"HIGH","actor":"admin","target":"account","meta":{"active":true},"out":"SUCCESS","source":"db"},"admin.owner_verified":{"sev":"MEDIUM","actor":"admin","target":"profile","meta":{"verified":true},"out":"SUCCESS","source":"db"},"admin.user_suspended":{"sev":"HIGH","actor":"admin","target":"account","meta":{"active":false},"out":"SUCCESS","source":"db"},"admin.owner_unverified":{"sev":"MEDIUM","actor":"admin","target":"profile","meta":{"verified":false},"out":"SUCCESS","source":"db"},"property.approved":{"sev":"HIGH","actor":"admin","target":"property","meta":{"from":"pending approved rejected changes_requested suspended","to":"approved","verification_id":"uuid"},"out":"SUCCESS","source":"db"},"property.rejected":{"sev":"HIGH","actor":"admin","target":"property","meta":{"from":"pending approved rejected changes_requested suspended","to":"rejected","verification_id":"uuid"},"out":"SUCCESS","source":"db"},"property.changes_requested":{"sev":"HIGH","actor":"admin","target":"property","meta":{"from":"pending approved rejected changes_requested suspended","to":"changes_requested","verification_id":"uuid"},"out":"SUCCESS","source":"db"},"property.suspended":{"sev":"HIGH","actor":"admin","target":"property","meta":{"from":"pending approved rejected changes_requested suspended draft","to":"suspended","verification_id":"optional_uuid"},"out":"SUCCESS","source":"db"},"property.paused":{"sev":"MEDIUM","actor":"admin","target":"property","meta":{"active":false},"out":"SUCCESS","source":"db"},"property.resumed":{"sev":"MEDIUM","actor":"admin","target":"property","meta":{"active":true},"out":"SUCCESS","source":"db"},"property.archived":{"sev":"MEDIUM","actor":"admin","target":"property","meta":{"active":false},"out":"SUCCESS","source":"db"},"property.restored":{"sev":"MEDIUM","actor":"admin","target":"property","meta":{"active":true},"out":"SUCCESS","source":"db"},"report.status_changed":{"sev":"MEDIUM","actor":"admin","target":"report","meta":{"from":"open under_review resolved dismissed","to":"open under_review resolved dismissed"},"out":"SUCCESS","source":"db"},"report.notes_changed":{"sev":"MEDIUM","actor":"admin","target":"report","meta":{"fields_changed":true},"out":"SUCCESS","source":"db"},"support.status_changed":{"sev":"MEDIUM","actor":"admin","target":"ticket","meta":{"from":"open in_progress resolved","to":"open in_progress resolved"},"out":"SUCCESS","source":"db"},"support.reopened":{"sev":"INFO","actor":"sender","target":"ticket","meta":{"from":"resolved","to":"open"},"out":"SUCCESS","source":"db"},"catalog.city_created":{"sev":"LOW","actor":"admin","target":"city","meta":{"active":"boolean","fields_changed":true},"out":"SUCCESS","source":"db"},"catalog.city_updated":{"sev":"LOW","actor":"admin","target":"city","meta":{"active":"boolean","fields_changed":true},"out":"SUCCESS","source":"db"},"catalog.city_deleted":{"sev":"LOW","actor":"admin","target":"city","meta":{"active":"boolean","fields_changed":true},"out":"SUCCESS","source":"db"},"catalog.college_created":{"sev":"LOW","actor":"admin","target":"college","meta":{"active":"boolean","fields_changed":true},"out":"SUCCESS","source":"db"},"catalog.college_updated":{"sev":"LOW","actor":"admin","target":"college","meta":{"active":"boolean","fields_changed":true},"out":"SUCCESS","source":"db"},"catalog.college_deleted":{"sev":"LOW","actor":"admin","target":"college","meta":{"active":"boolean","fields_changed":true},"out":"SUCCESS","source":"db"},"catalog.amenity_created":{"sev":"LOW","actor":"admin","target":"amenity","meta":{"active":"boolean","fields_changed":true},"out":"SUCCESS","source":"db"},"catalog.amenity_updated":{"sev":"LOW","actor":"admin","target":"amenity","meta":{"active":"boolean","fields_changed":true},"out":"SUCCESS","source":"db"},"catalog.amenity_deleted":{"sev":"LOW","actor":"admin","target":"amenity","meta":{"active":"boolean","fields_changed":true},"out":"SUCCESS","source":"db"},"alert.flagged":{"sev":"MEDIUM","actor":"admin","target":"event","meta":{},"out":"SUCCESS","source":"db"},"alert.acknowledged":{"sev":"MEDIUM","actor":"admin","target":"event","meta":{},"out":"SUCCESS","source":"db"},"alert.resolved":{"sev":"MEDIUM","actor":"admin","target":"event","meta":{},"out":"SUCCESS","source":"db"},"alert.reopened":{"sev":"MEDIUM","actor":"admin","target":"event","meta":{},"out":"SUCCESS","source":"db"},"admin.security_export":{"sev":"MEDIUM","actor":"admin","target":null,"meta":{},"out":"SUCCESS","source":"db"},"auth.mfa_enrolled":{"sev":"HIGH","actor":"self","target":"account","meta":{},"out":"SUCCESS","source":"server"},"auth.mfa_removed":{"sev":"HIGH","actor":"self","target":"account","meta":{},"out":"SUCCESS","source":"server"},"auth.sessions_revoked":{"sev":"HIGH","actor":"self","target":"account","meta":{"operation":"local others global"},"out":"SUCCESS","source":"server"},"upload.accepted":{"sev":"MEDIUM","actor":"known","target":"property","meta":{"operation":"image evidence avatar"},"out":"SUCCESS","source":"server"},"upload.rejected":{"sev":"MEDIUM","actor":"known","target":"property","meta":{"operation":"image evidence avatar"},"out":"FAILURE","source":"server"},"upload.scan_unavailable":{"sev":"MEDIUM","actor":"known","target":"property","meta":{"operation":"image evidence avatar"},"out":"UNKNOWN","source":"server"},"admin.retention_executed":{"sev":"HIGH","actor":"admin","target":null,"meta":{},"out":"SUCCESS","source":"db"}}
$catalog$::jsonb -> kind
$$;

create policy hh_scanned_insert on storage.objects as restrictive for insert to anon,authenticated
with check (bucket_id not in ('property-images','verification-evidence','avatars'));
create policy hh_scanned_update on storage.objects as restrictive for update to anon,authenticated
using (bucket_id not in ('property-images','verification-evidence','avatars'))
with check (bucket_id not in ('property-images','verification-evidence','avatars'));

create table hh_access.upload_window (
 user_id uuid primary key references public.profiles(id) on delete cascade,
 started_at timestamptz not null,
 attempts integer not null
);
alter table hh_access.upload_window enable row level security;
revoke all on hh_access.upload_window from public,anon,authenticated,service_role;

create function public.reserve_scanned_upload(p_property uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare allowed integer;
begin
 if public.hh_session_active() is not true or not exists(
  select from public.properties where id=p_property and owner_id=auth.uid() and archived_at is null and status<>'suspended'
 ) then raise insufficient_privilege; end if;
 insert into hh_access.upload_window as w values(auth.uid(),clock_timestamp(),1)
 on conflict(user_id) do update set attempts=case when w.started_at<=clock_timestamp()-interval '5 minutes' then 1 else w.attempts+1 end,
 started_at=case when w.started_at<=clock_timestamp()-interval '5 minutes' then clock_timestamp() else w.started_at end
 where w.attempts<20 or w.started_at<=clock_timestamp()-interval '5 minutes'
 returning attempts into allowed;
 return allowed is not null;
end $$;
revoke all on function public.reserve_scanned_upload(uuid) from public,anon,authenticated,service_role;
grant execute on function public.reserve_scanned_upload(uuid) to authenticated;

create function hh_access.retention_eligible(p_now timestamptz) returns setof uuid
language sql stable set search_path='' as $$
 select e.id from hh_access.security_events e
 where e.severity<>'CRITICAL'
 and e.created_at<p_now-case when e.category='auth' then interval '90 days'
     when e.outcome='DENIED' then interval '180 days' else interval '365 days' end
 and not exists(select from hh_access.security_alerts a where a.event_id=e.id)
 order by e.created_at,e.id
$$;
revoke all on function hh_access.retention_eligible(timestamptz) from public,anon,authenticated,service_role;
create function public.security_retention(p_limit integer default 100,p_confirmation text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare affected integer;
begin
 perform hh_access.require_recent_admin();
 if p_limit is null or p_limit not between 1 and 500 then raise invalid_parameter_value; end if;
 if p_confirmation is null then
   return jsonb_build_object('mode','preview','eligible',(select count(*) from hh_access.retention_eligible(now())),
      'batch_limit',p_limit);
 end if;
 if p_confirmation<>'DELETE EXPIRED AUDIT EVENTS' then raise invalid_parameter_value; end if;
 perform pg_advisory_xact_lock(92711);
 delete from hh_access.security_events where id in (select r.id from hh_access.retention_eligible(now()) as r(id) limit p_limit);
 get diagnostics affected=row_count;
 insert into hh_access.security_events(event_type,outcome,actor_id,actor_role)
 values('admin.retention_executed','SUCCESS',auth.uid(),'admin');
 return jsonb_build_object('mode','executed','deleted',affected);
end $$;
revoke all on function public.security_retention(integer,text) from public,anon,authenticated,service_role;
grant execute on function public.security_retention(integer,text) to authenticated;
commit;
