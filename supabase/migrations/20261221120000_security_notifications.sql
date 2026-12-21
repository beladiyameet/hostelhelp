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
  },
  "auth.mfa_enrolled": {
    "sev": "HIGH",
    "actor": "self",
    "target": "account",
    "meta": {},
    "out": "SUCCESS",
    "source": "server"
  },
  "auth.mfa_removed": {
    "sev": "HIGH",
    "actor": "self",
    "target": "account",
    "meta": {},
    "out": "SUCCESS",
    "source": "server"
  },
  "auth.sessions_revoked": {
    "sev": "HIGH",
    "actor": "self",
    "target": "account",
    "meta": {
      "operation": "local others global"
    },
    "out": "SUCCESS",
    "source": "server"
  }
}
$catalog$::jsonb -> kind
$$;

-- Only trustworthy, attributable account changes create a personal notice.
create function hh_access.notify_account_change() returns trigger
language plpgsql security definer set search_path='' as $$
declare notice text;
begin
  if new.actor_id is null or new.target_id is distinct from new.actor_id or new.outcome<>'SUCCESS' then return null; end if;
  notice:=case new.event_type
    when 'auth.mfa_enrolled' then 'An authenticator was added to your account.'
    when 'auth.mfa_removed' then 'An authenticator was removed from your account.'
    when 'auth.sessions_revoked' then 'One or more sessions were ended from account settings.'
    when 'auth.password_changed' then 'Your account password was changed.'
  end;
  if notice is null then return null; end if;
  perform pg_advisory_xact_lock(hashtextextended(new.actor_id::text||new.event_type,831));
  if exists(select from public.notifications where user_id=new.actor_id and type='system' and body=notice
       and created_at>clock_timestamp()-interval '5 minutes') then return null; end if;
  insert into public.notifications(user_id,type,title,body)
  select id,'system','Account security',notice from public.profiles
  where id=new.actor_id and is_active and deleted_at is null;
  return null;
end $$;
revoke all on function hh_access.notify_account_change() from public,anon,authenticated,service_role;
create trigger notify_account_change after insert on hh_access.security_events
for each row execute function hh_access.notify_account_change();

create function hh_access.flag_provider_failure() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  insert into hh_access.security_alerts values(new.id,'open',1) on conflict do nothing;
  if found then
    insert into hh_access.security_alert_history(event_id,revision,status,reason,actor_id)
    values(new.id,1,'open','provider_failure',null);
  end if;
  return null;
end $$;
revoke all on function hh_access.flag_provider_failure() from public,anon,authenticated,service_role;
create trigger flag_provider_failure after insert on hh_access.security_events for each row
when(new.event_type='admin.auth_sync' and new.outcome='FAILURE')
execute function hh_access.flag_provider_failure();
commit;
