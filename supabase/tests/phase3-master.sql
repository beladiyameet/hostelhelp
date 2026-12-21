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
select pg_temp.expect(public.account_security_recent());
select pg_temp.expect((public.center_summary(now()-interval '100 days',now(),'{"outcome":"FAILURE"}')->>'failed')::integer>=1);
select pg_temp.expect(public.center_detail('7931a536-87d8-465c-8bf0-f88a2f820199')->>'actor_hint' is null);
select pg_temp.expect((public.security_retention(1)->>'eligible')::integer>=1);
select public.center_alert_change('7931a536-87d8-465c-8bf0-f88a2f820199',0,'flagged','review');
do $$begin
 begin
   perform public.center_alert_change('7931a536-87d8-465c-8bf0-f88a2f820199',0,'flagged','review');
   raise exception 'Duplicate flag unexpectedly succeeded';
 exception when serialization_failure then null;
 end;
end $$;
select public.center_alert_change('7931a536-87d8-465c-8bf0-f88a2f820199',1,'acknowledged','review');
select public.center_alert_change('7931a536-87d8-465c-8bf0-f88a2f820199',2,'resolved','investigated');
select public.center_alert_change('7931a536-87d8-465c-8bf0-f88a2f820199',3,'reopened','follow_up');
select public.security_retention(1,'DELETE EXPIRED AUDIT EVENTS');
select pg_temp.expect(public.center_detail('7931a536-87d8-465c-8bf0-f88a2f820199') is not null);
select set_config('request.jwt.claims','{"sub":"7931a536-87d8-465c-8bf0-f88a2f820181","role":"authenticated","aal":"aal1","session_id":"7931a536-87d8-465c-8bf0-f88a2f820191"}',true) is not null;
do $$begin
 begin perform public.center_summary(now()-interval '1 day',now(),'{}'); raise exception 'Non-admin read unexpectedly succeeded'; exception when insufficient_privilege then null; end;
 begin perform public.security_retention(); raise exception 'Non-admin retention unexpectedly succeeded'; exception when insufficient_privilege then null; end;
end $$;
reset role;
select pg_temp.expect(not has_table_privilege('authenticated','hh_access.security_alert_history','INSERT,UPDATE,DELETE'));
rollback;
