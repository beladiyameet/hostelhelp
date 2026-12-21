begin;
create or replace function hh_access.event_spec(kind text) returns jsonb
language sql immutable set search_path='' as $$
select $catalog$
{
  "auth.login_succeeded": {
    "sev": "INFO",
    "actor": "self",
    "target": "account",
    "meta": {},
    "out": "SUCCESS",
    "source": "server"
  },
  "auth.email_verified": {
    "sev": "INFO",
    "actor": "self",
    "target": "account",
    "meta": {},
    "out": "SUCCESS",
    "source": "server"
  },
  "auth.recovery_verified": {
    "sev": "INFO",
    "actor": "self",
    "target": "account",
    "meta": {},
    "out": "SUCCESS",
    "source": "server"
  },
  "auth.password_changed": {
    "sev": "HIGH",
    "actor": "self",
    "target": "account",
    "meta": {},
    "out": "SUCCESS",
    "source": "server"
  },
  "auth.login_failed": {
    "sev": "LOW",
    "actor": "none",
    "target": null,
    "meta": {},
    "out": "FAILURE",
    "source": "server"
  },
  "auth.registration_requested": {
    "sev": "INFO",
    "actor": "none",
    "target": null,
    "meta": {},
    "out": "SUCCESS",
    "source": "server"
  },
  "auth.password_reset_requested": {
    "sev": "INFO",
    "actor": "none",
    "target": null,
    "meta": {},
    "out": "SUCCESS",
    "source": "server"
  },
  "auth.operation_unconfirmed": {
    "sev": "MEDIUM",
    "actor": "optional",
    "target": null,
    "meta": {
      "operation": "login registration verification recovery reset password"
    },
    "out": "UNKNOWN",
    "source": "server"
  },
  "auth.operation_failed": {
    "sev": "LOW",
    "actor": "optional",
    "target": null,
    "meta": {
      "operation": "registration verification recovery reset password"
    },
    "out": "FAILURE",
    "source": "server"
  },
  "auth.logout_succeeded": {
    "sev": "INFO",
    "actor": "none",
    "target": null,
    "meta": {
      "provider_result": "confirmed failed unknown"
    },
    "out": "SUCCESS",
    "source": "server"
  },
  "auth.logout_failed": {
    "sev": "MEDIUM",
    "actor": "none",
    "target": null,
    "meta": {
      "provider_result": "confirmed failed unknown"
    },
    "out": "FAILURE",
    "source": "server"
  },
  "access.suspended_denied": {
    "sev": "MEDIUM",
    "actor": "known",
    "target": null,
    "meta": {
      "surface": "protected admin login role"
    },
    "out": "DENIED",
    "source": "server"
  },
  "access.role_denied": {
    "sev": "MEDIUM",
    "actor": "known",
    "target": null,
    "meta": {
      "surface": "protected admin login role"
    },
    "out": "DENIED",
    "source": "server"
  },
  "admin.auth_sync": {
    "sev": "HIGH",
    "actor": "admin",
    "target": "account",
    "meta": {
      "operation": "ban unban"
    },
    "out": "SUCCESS FAILURE UNKNOWN",
    "source": "server"
  },
  "admin.operation_failed": {
    "sev": "MEDIUM",
    "actor": "admin",
    "target": "account",
    "meta": {
      "operation": "suspend reinstate"
    },
    "out": "FAILURE",
    "source": "server"
  },
  "admin.user_reinstated": {
    "sev": "HIGH",
    "actor": "admin",
    "target": "account",
    "meta": {
      "active": true
    },
    "out": "SUCCESS",
    "source": "db"
  },
  "admin.owner_verified": {
    "sev": "MEDIUM",
    "actor": "admin",
    "target": "profile",
    "meta": {
      "verified": true
    },
    "out": "SUCCESS",
    "source": "db"
  },
  "admin.user_suspended": {
    "sev": "HIGH",
    "actor": "admin",
    "target": "account",
    "meta": {
      "active": false
    },
    "out": "SUCCESS",
    "source": "db"
  },
  "admin.owner_unverified": {
    "sev": "MEDIUM",
    "actor": "admin",
    "target": "profile",
    "meta": {
      "verified": false
    },
    "out": "SUCCESS",
    "source": "db"
  },
  "property.approved": {
    "sev": "HIGH",
    "actor": "admin",
    "target": "property",
    "meta": {
      "from": "pending approved rejected changes_requested suspended",
      "to": "approved",
      "verification_id": "uuid"
    },
    "out": "SUCCESS",
    "source": "db"
  },
  "property.rejected": {
    "sev": "HIGH",
    "actor": "admin",
    "target": "property",
    "meta": {
      "from": "pending approved rejected changes_requested suspended",
      "to": "rejected",
      "verification_id": "uuid"
    },
    "out": "SUCCESS",
    "source": "db"
  },
  "property.changes_requested": {
    "sev": "HIGH",
    "actor": "admin",
    "target": "property",
    "meta": {
      "from": "pending approved rejected changes_requested suspended",
      "to": "changes_requested",
      "verification_id": "uuid"
    },
    "out": "SUCCESS",
    "source": "db"
  },
  "property.suspended": {
    "sev": "HIGH",
    "actor": "admin",
    "target": "property",
    "meta": {
      "from": "pending approved rejected changes_requested suspended draft",
      "to": "suspended",
      "verification_id": "optional_uuid"
    },
    "out": "SUCCESS",
    "source": "db"
  },
  "property.paused": {
    "sev": "MEDIUM",
    "actor": "admin",
    "target": "property",
    "meta": {
      "active": false
    },
    "out": "SUCCESS",
    "source": "db"
  },
  "property.resumed": {
    "sev": "MEDIUM",
    "actor": "admin",
    "target": "property",
    "meta": {
      "active": true
    },
    "out": "SUCCESS",
    "source": "db"
  },
  "property.archived": {
    "sev": "MEDIUM",
    "actor": "admin",
    "target": "property",
    "meta": {
      "active": false
    },
    "out": "SUCCESS",
    "source": "db"
  },
  "property.restored": {
    "sev": "MEDIUM",
    "actor": "admin",
    "target": "property",
    "meta": {
      "active": true
    },
    "out": "SUCCESS",
    "source": "db"
  },
  "report.status_changed": {
    "sev": "MEDIUM",
    "actor": "admin",
    "target": "report",
    "meta": {
      "from": "open under_review resolved dismissed",
      "to": "open under_review resolved dismissed"
    },
    "out": "SUCCESS",
    "source": "db"
  },
  "report.notes_changed": {
    "sev": "MEDIUM",
    "actor": "admin",
    "target": "report",
    "meta": {
      "fields_changed": true
    },
    "out": "SUCCESS",
    "source": "db"
  },
  "support.status_changed": {
    "sev": "MEDIUM",
    "actor": "admin",
    "target": "ticket",
    "meta": {
      "from": "open in_progress resolved",
      "to": "open in_progress resolved"
    },
    "out": "SUCCESS",
    "source": "db"
  },
  "support.reopened": {
    "sev": "INFO",
    "actor": "sender",
    "target": "ticket",
    "meta": {
      "from": "resolved",
      "to": "open"
    },
    "out": "SUCCESS",
    "source": "db"
  },
  "catalog.city_created": {
    "sev": "LOW",
    "actor": "admin",
    "target": "city",
    "meta": {
      "active": "boolean",
      "fields_changed": true
    },
    "out": "SUCCESS",
    "source": "db"
  },
  "catalog.city_updated": {
    "sev": "LOW",
    "actor": "admin",
    "target": "city",
    "meta": {
      "active": "boolean",
      "fields_changed": true
    },
    "out": "SUCCESS",
    "source": "db"
  },
  "catalog.city_deleted": {
    "sev": "LOW",
    "actor": "admin",
    "target": "city",
    "meta": {
      "active": "boolean",
      "fields_changed": true
    },
    "out": "SUCCESS",
    "source": "db"
  },
  "catalog.college_created": {
    "sev": "LOW",
    "actor": "admin",
    "target": "college",
    "meta": {
      "active": "boolean",
      "fields_changed": true
    },
    "out": "SUCCESS",
    "source": "db"
  },
  "catalog.college_updated": {
    "sev": "LOW",
    "actor": "admin",
    "target": "college",
    "meta": {
      "active": "boolean",
      "fields_changed": true
    },
    "out": "SUCCESS",
    "source": "db"
  },
  "catalog.college_deleted": {
    "sev": "LOW",
    "actor": "admin",
    "target": "college",
    "meta": {
      "active": "boolean",
      "fields_changed": true
    },
    "out": "SUCCESS",
    "source": "db"
  },
  "catalog.amenity_created": {
    "sev": "LOW",
    "actor": "admin",
    "target": "amenity",
    "meta": {
      "active": "boolean",
      "fields_changed": true
    },
    "out": "SUCCESS",
    "source": "db"
  },
  "catalog.amenity_updated": {
    "sev": "LOW",
    "actor": "admin",
    "target": "amenity",
    "meta": {
      "active": "boolean",
      "fields_changed": true
    },
    "out": "SUCCESS",
    "source": "db"
  },
  "catalog.amenity_deleted": {
    "sev": "LOW",
    "actor": "admin",
    "target": "amenity",
    "meta": {
      "active": "boolean",
      "fields_changed": true
    },
    "out": "SUCCESS",
    "source": "db"
  },
  "alert.flagged": {
    "sev": "MEDIUM",
    "actor": "admin",
    "target": "event",
    "meta": {},
    "out": "SUCCESS",
    "source": "db"
  },
  "alert.acknowledged": {
    "sev": "MEDIUM",
    "actor": "admin",
    "target": "event",
    "meta": {},
    "out": "SUCCESS",
    "source": "db"
  },
  "alert.resolved": {
    "sev": "MEDIUM",
    "actor": "admin",
    "target": "event",
    "meta": {},
    "out": "SUCCESS",
    "source": "db"
  },
  "alert.reopened": {
    "sev": "MEDIUM",
    "actor": "admin",
    "target": "event",
    "meta": {},
    "out": "SUCCESS",
    "source": "db"
  },
  "admin.security_export": {
    "sev": "MEDIUM",
    "actor": "admin",
    "target": null,
    "meta": {},
    "out": "SUCCESS",
    "source": "db"
  }
}
$catalog$::jsonb -> kind
$$;
create function hh_access.center_project(e hh_access.security_events) returns jsonb
language sql immutable set search_path='' as $$
select jsonb_build_object('id',e.id,'at',e.created_at,'type',e.event_type,'category',e.category,
  'severity',e.severity,'outcome',e.outcome,'actor_role',e.actor_role,'actor_hint',left(e.actor_id::text,8),
  'target_type',e.target_type,'target_hint',left(e.target_id::text,8),'reason',e.reason_code)
$$;
revoke all on function hh_access.center_project(hh_access.security_events) from public,anon,authenticated,service_role;
create function hh_access.center_rows(p_start timestamptz, p_end timestamptz, p_filters jsonb)
returns setof hh_access.security_events language plpgsql stable set search_path='' as $$
begin
  if public.is_admin() is not true then raise insufficient_privilege; end if;
  if p_start is null or p_end is null or not isfinite(p_start) or not isfinite(p_end)
    or p_start>=p_end or p_end-p_start>interval '366 days'
    or jsonb_typeof(p_filters) is distinct from 'object' then raise invalid_parameter_value; end if;
  return query select e.* from hh_access.security_events e
    where e.created_at>=p_start and e.created_at<p_end
    and (p_filters->>'category' is null or e.category=p_filters->>'category')
    and (p_filters->>'severity' is null or e.severity=p_filters->>'severity')
    and (p_filters->>'outcome' is null or e.outcome=p_filters->>'outcome')
    and (p_filters->>'event_type' is null or e.event_type=p_filters->>'event_type')
    and (p_filters->>'actor_role' is null or e.actor_role=p_filters->>'actor_role')
    and (p_filters->>'target_type' is null or e.target_type=p_filters->>'target_type');
end $$;
revoke all on function hh_access.center_rows(timestamptz,timestamptz,jsonb) from public,anon,authenticated,service_role;
create table hh_access.security_alerts (
  event_id uuid primary key references hh_access.security_events(id) on delete restrict,
  status text not null check(status in ('open','acknowledged','resolved')),
  revision integer not null
);
create table hh_access.security_alert_history (
  event_id uuid not null references hh_access.security_alerts(event_id) on delete restrict,
  revision integer not null,
  status text not null,
  reason text not null,
  actor_id uuid,
  created_at timestamptz not null default clock_timestamp(),
  primary key(event_id,revision)
);
alter table hh_access.security_alerts enable row level security;
alter table hh_access.security_alert_history enable row level security;
revoke all on hh_access.security_alerts,hh_access.security_alert_history from public,anon,authenticated,service_role;

create function public.center_events(p_start timestamptz,p_end timestamptz,p_filters jsonb,p_limit integer,p_at timestamptz default null,p_id uuid default null) returns setof jsonb
language plpgsql security definer set search_path='' as $$
begin
 if p_limit is null or p_limit not between 1 and 100 or (p_at is null)<>(p_id is null)
   or (p_at is not null and (p_at<p_start or p_at>=p_end)) then raise invalid_parameter_value; end if;
 return query select hh_access.center_project(e) from hh_access.center_rows(p_start,p_end,p_filters) e
 where p_at is null or (e.created_at,e.id)<(p_at,p_id)
 order by e.created_at desc,e.id desc limit p_limit;
end;
$$;
revoke all on function public.center_events(timestamptz,timestamptz,jsonb,integer,timestamptz,uuid) from public,anon,authenticated,service_role;
grant execute on function public.center_events(timestamptz,timestamptz,jsonb,integer,timestamptz,uuid) to authenticated;
create function public.center_summary(p_start timestamptz,p_end timestamptz,p_filters jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 return (with e as materialized (select * from hh_access.center_rows(p_start,p_end,p_filters))
 select jsonb_build_object('total',count(*),
 'success',count(*) filter(where event_type='auth.login_succeeded'),
 'failed',count(*) filter(where event_type='auth.login_failed'),
 'denied',count(*) filter(where outcome='DENIED'),
 'admin',count(*) filter(where actor_role='admin' and category<>'auth'),
 'alerts',(select count(*) from hh_access.security_alerts where status<>'resolved'),
 'severity',(select jsonb_object_agg(severity,n) from (select severity,count(*) n from e group by severity) s),
 'activity',(select jsonb_agg(to_jsonb(d) order by activity_day) from
 (select (created_at at time zone 'Asia/Kolkata')::date as activity_day,
 count(*) filter(where event_type='auth.login_succeeded') success,
 count(*) filter(where event_type='auth.login_failed') failed,
 count(*) filter(where outcome='DENIED') denied from e group by 1) d),
 'categories',(select jsonb_object_agg(category,n) from
 (select category,count(*) n from e where actor_role='admin' and category<>'auth' group by 1) g))
 from e);
end;
$$;
revoke all on function public.center_summary(timestamptz,timestamptz,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.center_summary(timestamptz,timestamptz,jsonb) to authenticated;
create function public.center_detail(p_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare e hh_access.security_events;
begin
 if public.is_admin() is not true then raise insufficient_privilege; end if;
 select * into e from hh_access.security_events where id=p_id;
 if not found then return null; end if;
 return hh_access.center_project(e)||jsonb_build_object(
 'metadata',e.metadata-'verification_id',
 'related',(select coalesce(jsonb_agg(hh_access.center_project(r)), '[]')
 from (select * from hh_access.security_events where correlation_id=e.correlation_id and id<>e.id
 order by created_at desc,id desc limit 50) r),
 'alert',(select to_jsonb(a) from hh_access.security_alerts a where a.event_id=e.id),
 'transitions',(select jsonb_agg(jsonb_build_object('status',h.status,'reason',h.reason,'at',h.created_at)
 order by h.revision desc) from (select * from hh_access.security_alert_history where event_id=e.id
 order by revision desc limit 100) h));
end;
$$;
revoke all on function public.center_detail(uuid) from public,anon,authenticated,service_role;
grant execute on function public.center_detail(uuid) to authenticated;
create function public.center_alerts(p_status text) returns setof jsonb
language plpgsql security definer set search_path='' as $$
begin
 if public.is_admin() is not true then raise insufficient_privilege; end if;
 if p_status is not null and p_status not in ('open','acknowledged','resolved') then raise invalid_parameter_value; end if;
 return query select hh_access.center_project(e)||jsonb_build_object('status',a.status)
 from hh_access.security_alerts a join hh_access.security_events e on e.id=a.event_id
 where p_status is null or a.status=p_status order by e.created_at desc,e.id desc limit 100;
end;
$$;
revoke all on function public.center_alerts(text) from public,anon,authenticated,service_role;
grant execute on function public.center_alerts(text) to authenticated;
create function hh_access.require_recent_admin() returns void language plpgsql stable set search_path='' as $$
begin
 if public.is_admin() is not true or not exists (
 select from jsonb_array_elements(coalesce(auth.jwt()->'amr','[]')) a
 where a->>'method' in ('password','totp') and a->>'timestamp' ~ '^[0-9]{1,12}$'
 and to_timestamp((a->>'timestamp')::double precision) between now()-interval '10 minutes' and now()
 ) then raise insufficient_privilege; end if;
end $$;
revoke all on function hh_access.require_recent_admin() from public,anon,authenticated,service_role;
create function public.center_alert_change(p_id uuid,p_revision integer,p_action text,p_reason text) returns void
language plpgsql security definer set search_path='' as $$
declare next_status text; kind text;
begin
 perform hh_access.require_recent_admin();
 if p_reason is null or p_reason not in ('review','investigated','expected_activity','follow_up') then raise invalid_parameter_value; end if;
 if p_action='flagged' and p_revision=0 then
   next_status:='open';
   insert into hh_access.security_alerts values(p_id,next_status,1) on conflict do nothing;
 else
   next_status:=case p_action when 'acknowledged' then 'acknowledged' when 'resolved' then 'resolved' when 'reopened' then 'open' end;
   update hh_access.security_alerts set status=next_status,revision=revision+1
   where event_id=p_id and revision=p_revision and
   ((p_action='acknowledged' and status='open') or (p_action='resolved' and status in ('open','acknowledged')) or
    (p_action='reopened' and status='resolved'));
 end if;
 if not found then raise serialization_failure; end if;
 kind:='alert.'||p_action;
 insert into hh_access.security_alert_history(event_id,revision,status,reason,actor_id)
 values(p_id,p_revision+1,next_status,p_reason,auth.uid());
 insert into hh_access.security_events(event_type,outcome,actor_id,actor_role,target_type,target_id)
 values(kind,'SUCCESS',auth.uid(),'admin','event',p_id);
end;
$$;
revoke all on function public.center_alert_change(uuid,integer,text,text) from public,anon,authenticated,service_role;
grant execute on function public.center_alert_change(uuid,integer,text,text) to authenticated;
create function public.center_export(p_start timestamptz,p_end timestamptz,p_filters jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare payload jsonb;
begin
 perform hh_access.require_recent_admin();
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,781));
 if (select count(*) from hh_access.security_events where actor_id=auth.uid() and event_type='admin.security_export'
     and created_at>now()-interval '1 minute')>=3 then raise exception using errcode='P0429',message='Export limit reached'; end if;
 select coalesce(jsonb_agg(hh_access.center_project(e) order by e.created_at desc,e.id desc),'[]') into payload
 from (select * from hh_access.center_rows(p_start,p_end,p_filters) order by created_at desc,id desc limit 5001) e;
 if jsonb_array_length(payload)>5000 then return jsonb_build_object('too_many',true); end if;
 insert into hh_access.security_events(event_type,outcome,actor_id,actor_role)
 values('admin.security_export','SUCCESS',auth.uid(),'admin');
 return jsonb_build_object('rows',payload);
end;
$$;
revoke all on function public.center_export(timestamptz,timestamptz,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.center_export(timestamptz,timestamptz,jsonb) to authenticated;
commit;
