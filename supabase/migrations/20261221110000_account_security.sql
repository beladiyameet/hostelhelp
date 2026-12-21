begin;
create function public.account_assurance_ok() returns boolean
language sql stable security definer set search_path='' as $$
  select auth.role()='authenticated' and auth.uid() is not null
    and (auth.jwt()->>'aal'='aal2' or not exists (
      select from auth.mfa_factors where user_id=auth.uid() and status='verified'
    ))
    and exists (
      select from auth.sessions where user_id=auth.uid()
        and id::text=auth.jwt()->>'session_id'
    )
$$;
revoke all on function public.account_assurance_ok() from public,anon,authenticated,service_role;
grant execute on function public.account_assurance_ok() to authenticated;

create or replace function public.hh_session_active() returns boolean
language sql stable security definer set search_path='' as $$
  select auth.role()='authenticated' and public.hh_access_status()->>'state'='active'
    and public.account_assurance_ok()
$$;

create function public.account_security_recent() returns boolean
language sql stable security definer set search_path='' as $$
 select public.hh_session_active() and exists (
   select from jsonb_array_elements(coalesce(auth.jwt()->'amr','[]')) a
   where a->>'method' in ('password','totp') and a->>'timestamp' ~ '^[0-9]{1,12}$'
   and to_timestamp((a->>'timestamp')::double precision) between now()-interval '10 minutes' and now()
 )
$$;
revoke all on function public.account_security_recent() from public,anon,authenticated,service_role;
grant execute on function public.account_security_recent() to authenticated;

create or replace function hh_access.require_recent_admin() returns void language plpgsql stable set search_path='' as $$
begin
 if public.is_admin() is not true or public.account_security_recent() is not true then raise insufficient_privilege; end if;
end $$;

create function public.personal_login_history() returns table(at timestamptz,event_type text,outcome text)
language plpgsql stable security definer set search_path='' as $$
begin
 if public.hh_session_active() is not true then raise insufficient_privilege; end if;
 return query select e.created_at,e.event_type,e.outcome from hh_access.security_events e
 where e.actor_id=auth.uid() and e.event_type in ('auth.login_succeeded','auth.password_changed','auth.recovery_verified')
 order by e.created_at desc,e.id desc limit 50;
end $$;
revoke all on function public.personal_login_history() from public,anon,authenticated,service_role;
grant execute on function public.personal_login_history() to authenticated;

create function public.account_session_summary() returns table(created_at timestamptz,current_session boolean)
language plpgsql stable security definer set search_path='' as $$
begin
 if public.hh_session_active() is not true then raise insufficient_privilege; end if;
 return query select s.created_at,s.id::text=auth.jwt()->>'session_id' from auth.sessions s
 where s.user_id=auth.uid() and (s.not_after is null or s.not_after>now())
 order by (s.id::text=auth.jwt()->>'session_id') desc,s.created_at desc limit 30;
end $$;
revoke all on function public.account_session_summary() from public,anon,authenticated,service_role;
grant execute on function public.account_session_summary() to authenticated;
alter function public.admin_set_account_active(uuid,boolean,text,boolean) rename to admin_set_account_active_audited;
alter function public.admin_set_account_active_audited(uuid,boolean,text,boolean) set schema hh_access;
revoke all on function hh_access.admin_set_account_active_audited(uuid,boolean,text,boolean) from public,anon,authenticated,service_role;
create function public.admin_set_account_active(p_target_user_id uuid,p_is_active boolean,
 p_reason text default null,p_confirmed boolean default false)
returns table(user_id uuid,role text,is_active boolean,is_verified_owner boolean,updated_at timestamptz)
language plpgsql security definer set search_path='' as $$
begin
 perform hh_access.require_recent_admin();
 return query select * from hh_access.admin_set_account_active_audited(p_target_user_id,p_is_active,p_reason,p_confirmed);
end $$;
revoke all on function public.admin_set_account_active(uuid,boolean,text,boolean) from public,anon,authenticated,service_role;
grant execute on function public.admin_set_account_active(uuid,boolean,text,boolean) to authenticated;
commit;
