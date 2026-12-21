-- Run on a disposable stack only after migrations 20–23.
begin;
insert into auth.users(id,email,raw_user_meta_data) values
('7931a536-87d8-465c-8bf0-f88a2f820180','admin@example.invalid','{"role":"owner","full_name":"Synthetic Admin"}'),
('7931a536-87d8-465c-8bf0-f88a2f820181','user@example.invalid','{"role":"seeker","user_type":"student","full_name":"Synthetic Seeker"}');
update public.profiles set role='admin' where id='7931a536-87d8-465c-8bf0-f88a2f820180';
insert into auth.sessions(id,user_id,created_at) values
('7931a536-87d8-465c-8bf0-f88a2f820190','7931a536-87d8-465c-8bf0-f88a2f820180',now()),
('7931a536-87d8-465c-8bf0-f88a2f820191','7931a536-87d8-465c-8bf0-f88a2f820181',now());
insert into hh_access.security_events(id,event_type,outcome,created_at) values
('7931a536-87d8-465c-8bf0-f88a2f820199','auth.login_failed','FAILURE',now()-interval '91 days');
create function pg_temp.expect(ok boolean) returns void language plpgsql as $$
begin if ok is not true then raise exception 'Phase 3 assertion failed'; end if; end $$;
set local role authenticated;
select set_config('request.jwt.claims',jsonb_build_object(
 'sub','7931a536-87d8-465c-8bf0-f88a2f820180','role','authenticated','aal','aal1',
 'session_id','7931a536-87d8-465c-8bf0-f88a2f820190',
 'amr',jsonb_build_array(jsonb_build_object('method','password','timestamp',floor(extract(epoch from now()))::bigint))
)::text,true) is not null;

reset role;
insert into hh_access.security_events(event_type,outcome,created_at,metadata)
select 'auth.operation_unconfirmed','UNKNOWN',now()-interval '4 hours','{"operation":"login"}'
from generate_series(1,5000);
set local role authenticated;
select pg_temp.expect(jsonb_array_length(public.center_export(now()-interval '5 hours',now(),'{"event_type":"auth.operation_unconfirmed"}')->'rows')=5000);
reset role;
insert into hh_access.security_events(event_type,outcome,created_at,metadata)
values ('auth.operation_unconfirmed','UNKNOWN',now()-interval '4 hours','{"operation":"login"}');
set local role authenticated;
select pg_temp.expect((public.center_export(now()-interval '5 hours',now(),'{"event_type":"auth.operation_unconfirmed"}')->>'too_many')::boolean);
select set_config('request.jwt.claims',jsonb_set(current_setting('request.jwt.claims')::jsonb,'{amr,0,timestamp}',to_jsonb(floor(extract(epoch from now()-interval '11 minutes'))::bigint))::text,true) is not null;
select pg_temp.expect(not public.account_security_recent());
do $$begin
 begin perform public.center_export(now()-interval '1 day',now(),'{}'); raise exception 'stale export accepted'; exception when insufficient_privilege then null; end;
 begin perform public.center_alert_change('7931a536-87d8-465c-8bf0-f88a2f820199',0,'flagged','review'); raise exception 'stale alert accepted'; exception when insufficient_privilege then null; end;
end $$;
reset role;
select pg_temp.expect(count(*)=1) from hh_access.security_events where event_type='admin.security_export' and actor_id='7931a536-87d8-465c-8bf0-f88a2f820180';
rollback;
