-- Disposable database only. Reuse the Phase 3.8B synthetic role and listing layout.
\set ON_ERROR_STOP on
begin;
CREATE OR REPLACE FUNCTION pg_temp.switch_ctx(
    p_role text,
    p_uid uuid DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
    EXECUTE 'RESET ROLE';
    IF p_role = 'postgres' THEN
        PERFORM set_config('request.jwt.claim.role', '', true);
        PERFORM set_config('request.jwt.claim.sub', '', true);
        PERFORM set_config('request.jwt.claims', '{}', true);
    ELSIF p_role = 'anon' THEN
        PERFORM set_config('request.jwt.claim.role', 'anon', true);
        PERFORM set_config('request.jwt.claim.sub', '', true);
        PERFORM set_config('request.jwt.claims', '{"role":"anon"}', true);
        EXECUTE 'SET LOCAL ROLE anon';
    ELSIF p_role = 'authenticated' THEN
        PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
        -- One transaction-local session per synthetic identity, reused across role switches.
        INSERT INTO auth.sessions(id,user_id,created_at)
        VALUES (p_uid,p_uid,clock_timestamp()) ON CONFLICT (id) DO NOTHING;
        PERFORM set_config('request.jwt.claim.sub', p_uid::text, true);
        PERFORM set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', p_uid::text, 'session_id', p_uid::text, 'aal', 'aal1',
            'amr', json_build_array(json_build_object('method','password','timestamp',floor(extract(epoch from now()))::bigint)))::text, true);
        EXECUTE 'SET LOCAL ROLE authenticated';
    ELSE
        RAISE EXCEPTION 'Unknown role context: %', p_role;
    END IF;
END;
$$;

DO $$
DECLARE
    v_owner uuid := 'a1000000-0000-4000-8900-000000000001';
    v_admin1 uuid := 'a2000000-0000-4000-8900-000000000001';
    v_admin2 uuid := 'a2000000-0000-4000-8900-000000000002';
    v_seeker uuid := 'a3000000-0000-4000-8900-000000000001';
    v_city uuid := 'b1000000-0000-4000-8900-000000000001';
    v_college uuid := 'b2000000-0000-4000-8900-000000000001';
    v_property_approved uuid := 'c1000000-0000-4000-8900-000000000001';
    v_property_rejected uuid := 'c1000000-0000-4000-8900-000000000002';
    v_property_changes uuid := 'c1000000-0000-4000-8900-000000000003';
    v_property_stale uuid := 'c1000000-0000-4000-8900-000000000004';
    v_property_rollback uuid := 'c1000000-0000-4000-8900-000000000005';
    v_property_resubmit uuid := 'c1000000-0000-4000-8900-000000000006';
    v_vr_approved uuid := 'd1000000-0000-4000-8900-000000000001';
    v_vr_rejected uuid := 'd1000000-0000-4000-8900-000000000002';
    v_vr_changes uuid := 'd1000000-0000-4000-8900-000000000003';
    v_vr_stale uuid := 'd1000000-0000-4000-8900-000000000004';
    v_vr_rollback uuid := 'd1000000-0000-4000-8900-000000000005';
    v_vr_resubmit uuid := 'd1000000-0000-4000-8900-000000000006';
BEGIN
    INSERT INTO auth.users(id, email, raw_user_meta_data) VALUES
        (v_owner, 'phase3a-owner@example.test', '{"role":"owner","full_name":"Phase Owner","display_name":"Phase Owner"}'::jsonb),
        (v_admin1, 'phase3a-admin1@example.test', '{"role":"owner","full_name":"Phase Admin 1","display_name":"Phase Admin 1"}'::jsonb),
        (v_admin2, 'phase3a-admin2@example.test', '{"role":"owner","full_name":"Phase Admin 2","display_name":"Phase Admin 2"}'::jsonb),
        (v_seeker, 'phase3a-seeker@example.test', '{"role":"seeker","user_type":"student","full_name":"Phase Seeker","display_name":"Phase Seeker"}'::jsonb);

    UPDATE public.profiles
    SET role = 'admin', user_type = NULL
    WHERE id IN (v_admin1, v_admin2);
    UPDATE public.public_profiles
    SET host_display_name = 'Phase Owner'
    WHERE id = v_owner;

    INSERT INTO public.cities(id, name, slug, state, is_active)
    VALUES (v_city, 'Phase 3A City', 'phase3a-38-city', 'Gujarat', true);
    INSERT INTO public.colleges(id, city_id, name, short_name, slug, locality, is_active)
    VALUES (v_college, v_city, 'Phase 3A College', 'P3AC', 'phase3a-38-college', 'Phase Area', true);

    INSERT INTO public.properties(
        id, owner_id, city_id, nearby_college_id, title, slug, description,
        property_type, gender_policy, locality, address_line, status, is_verified
    )
    VALUES
        (v_property_approved, v_owner, v_city, v_college, 'Approve Property', 'phase3a-approve-property', 'Approved property test listing', 'hostel', 'co_ed', 'Phase Area', '1 Test Road', 'pending', false),
        (v_property_rejected, v_owner, v_city, v_college, 'Reject Property', 'phase3a-reject-property', 'Rejected property test listing', 'pg', 'co_ed', 'Phase Area', '2 Test Road', 'pending', false),
        (v_property_changes, v_owner, v_city, v_college, 'Changes Property', 'phase3a-changes-property', 'Changes property test listing', 'hostel', 'co_ed', 'Phase Area', '3 Test Road', 'pending', false),
        (v_property_stale, v_owner, v_city, v_college, 'Stale Property', 'phase3a-stale-property', 'Stale property test listing', 'hostel', 'co_ed', 'Phase Area', '4 Test Road', 'pending', false),
        (v_property_rollback, v_owner, v_city, v_college, 'Rollback Property', 'phase3a-rollback-property', 'Rollback property test listing', 'hostel', 'co_ed', 'Phase Area', '5 Test Road', 'pending', false),
        (v_property_resubmit, v_owner, v_city, v_college, 'Resubmit Property', 'phase3a-resubmit-property', 'Resubmit property test listing', 'hostel', 'co_ed', 'Phase Area', '6 Test Road', 'rejected', false);

    INSERT INTO public.room_options(
        id, property_id, label, room_type, sharing_capacity,
        monthly_rent_inr, security_deposit_inr, total_beds, available_beds, is_available
    )
    VALUES
        ('e1000000-0000-4000-8900-000000000001', v_property_approved, 'Approved Room', 'twin_sharing', 2, 5000, 5000, 4, 4, true),
        ('e1000000-0000-4000-8900-000000000002', v_property_rejected, 'Rejected Room', 'twin_sharing', 2, 5000, 5000, 4, 4, true),
        ('e1000000-0000-4000-8900-000000000003', v_property_changes, 'Changes Room', 'twin_sharing', 2, 5000, 5000, 4, 4, true),
        ('e1000000-0000-4000-8900-000000000004', v_property_stale, 'Stale Room', 'twin_sharing', 2, 5000, 5000, 4, 4, true),
        ('e1000000-0000-4000-8900-000000000006', v_property_resubmit, 'Resubmit Room', 'twin_sharing', 2, 5000, 5000, 4, 4, true);

    INSERT INTO public.property_images(id, property_id, storage_path, is_cover)
    VALUES
        ('f1000000-0000-4000-8900-000000000001', v_property_approved, v_owner::text || '/' || v_property_approved::text || '/approved.jpg', true),
        ('f1000000-0000-4000-8900-000000000002', v_property_rejected, v_owner::text || '/' || v_property_rejected::text || '/rejected.jpg', true),
        ('f1000000-0000-4000-8900-000000000003', v_property_changes, v_owner::text || '/' || v_property_changes::text || '/changes.jpg', true),
        ('f1000000-0000-4000-8900-000000000004', v_property_stale, v_owner::text || '/' || v_property_stale::text || '/stale.jpg', true),
        ('f1000000-0000-4000-8900-000000000006', v_property_resubmit, v_owner::text || '/' || v_property_resubmit::text || '/resubmit.jpg', true);

    INSERT INTO public.verification_records(
        id, property_id, submitted_by, decision, evidence_notes, evidence_storage_paths
    )
    VALUES
        (v_vr_approved, v_property_approved, v_owner, 'pending', 'approved evidence', ARRAY[v_owner::text || '/' || v_property_approved::text || '/approved.pdf']),
        (v_vr_rejected, v_property_rejected, v_owner, 'pending', 'rejected evidence', ARRAY[v_owner::text || '/' || v_property_rejected::text || '/rejected.pdf']),
        (v_vr_changes, v_property_changes, v_owner, 'pending', 'changes evidence', ARRAY[v_owner::text || '/' || v_property_changes::text || '/changes.pdf']),
        (v_vr_stale, v_property_stale, v_owner, 'pending', 'stale evidence', ARRAY[v_owner::text || '/' || v_property_stale::text || '/stale.pdf']),
        (v_vr_rollback, v_property_rollback, v_owner, 'pending', 'rollback evidence', ARRAY[v_owner::text || '/' || v_property_rollback::text || '/rollback.pdf']),
        (v_vr_resubmit, v_property_resubmit, v_owner, 'changes_requested', 'resubmit evidence', ARRAY[v_owner::text || '/' || v_property_resubmit::text || '/resubmit.pdf']);
END;
$$;
create function pg_temp.expect(ok boolean) returns void language plpgsql as $$
begin if ok is not true then raise exception 'Audit assertion failed'; end if; end $$;
insert into public.reports(property_id,reporter_id,reason)
values('c1000000-0000-4000-8900-000000000001','a3000000-0000-4000-8900-000000000001','other');
select pg_temp.expect(not has_table_privilege(r,'hh_access.security_events','SELECT,INSERT,UPDATE,DELETE'))
from unnest(array['anon','authenticated','service_role']) r;
select pg_temp.expect(has_function_privilege(r,'public.record_security_event(uuid,text,text,uuid,uuid,uuid,jsonb)','EXECUTE')=(r='service_role'))
from unnest(array['anon','authenticated','service_role']) r;

-- Exercise every server observation at the RPC boundary, separately from trigger counts.
savepoint observation_contract;
set local role service_role;
select public.record_security_event(gen_random_uuid(),kind,result,actor::uuid,subject::uuid,gen_random_uuid(),meta::jsonb)
  from (values
    ('auth.login_succeeded','SUCCESS','a1000000-0000-4000-8900-000000000001','a1000000-0000-4000-8900-000000000001','{}'),
    ('auth.email_verified','SUCCESS','a1000000-0000-4000-8900-000000000001','a1000000-0000-4000-8900-000000000001','{}'),
    ('auth.recovery_verified','SUCCESS','a1000000-0000-4000-8900-000000000001','a1000000-0000-4000-8900-000000000001','{}'),
    ('auth.password_changed','SUCCESS','a1000000-0000-4000-8900-000000000001','a1000000-0000-4000-8900-000000000001','{}'),
    ('auth.login_failed','FAILURE',null,null,'{}'),
    ('auth.registration_requested','SUCCESS',null,null,'{}'),
    ('auth.password_reset_requested','SUCCESS',null,null,'{}'),
    ('auth.operation_unconfirmed','UNKNOWN',null,null,'{"operation":"login"}'),
    ('auth.operation_failed','FAILURE',null,null,'{"operation":"registration"}'),
    ('auth.logout_succeeded','SUCCESS',null,null,'{"provider_result":"confirmed"}'),
    ('auth.logout_failed','FAILURE',null,null,'{"provider_result":"confirmed"}'),
    ('access.suspended_denied','DENIED','a1000000-0000-4000-8900-000000000001',null,'{"surface":"protected"}'),
    ('access.role_denied','DENIED','a1000000-0000-4000-8900-000000000001',null,'{"surface":"protected"}'),
    ('admin.auth_sync','SUCCESS','a2000000-0000-4000-8900-000000000001','a1000000-0000-4000-8900-000000000001','{"operation":"ban"}'),
    ('admin.operation_failed','FAILURE','a2000000-0000-4000-8900-000000000001','a1000000-0000-4000-8900-000000000001','{"operation":"suspend"}')
  ) samples(kind,result,actor,subject,meta);
reset role;
select pg_temp.expect(count(distinct event_type)=15) from hh_access.security_events
where created_at>=now() and hh_access.event_spec(event_type)->>'source'='server';
rollback to observation_contract;

set local role service_role;
do $$ declare i uuid:=gen_random_uuid(); c uuid:=gen_random_uuid();
begin
  for j in 1..2 loop
    perform public.record_security_event(i,'auth.login_failed','FAILURE',null,null,c,'{}');
  end loop;
  begin
    perform public.record_security_event(i,'auth.registration_requested','SUCCESS',null,null,c,'{}');
    raise exception 'conflicting id accepted';
  exception when unique_violation then null; end;
  perform public.record_security_event(gen_random_uuid(),'auth.operation_unconfirmed','UNKNOWN',null,null,c,'{"operation":"login"}');
  begin
    perform public.record_security_event(gen_random_uuid(),'admin.user_suspended','SUCCESS','a2000000-0000-4000-8900-000000000001','a1000000-0000-4000-8900-000000000001',c,'{"active":false}');
    raise exception 'authority mismatch';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.record_security_event(gen_random_uuid(),'admin.auth_sync','SUCCESS','a1000000-0000-4000-8900-000000000001','a2000000-0000-4000-8900-000000000001',c,'{"operation":"ban"}');
    raise exception 'wrong actor';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.record_security_event(gen_random_uuid(),'auth.login_failed','FAILURE',null,null,c,'{"email":"forbidden"}');
    raise exception 'invalid metadata';
  exception when invalid_parameter_value then null; end;
end $$;
reset role;
select pg_temp.expect(count(*)=2 and count(distinct correlation_id)=1)
from hh_access.security_events where category='auth' and created_at>=now();
select pg_temp.switch_ctx('authenticated','a3000000-0000-4000-8900-000000000001');
select public.create_support_ticket('general','Fixture inquiry','Synthetic question');
select pg_temp.switch_ctx('authenticated','a2000000-0000-4000-8900-000000000001');
select count(*) from public.admin_set_account_active('a2000000-0000-4000-8900-000000000002',false,'Test reason',true);
select pg_temp.switch_ctx('anon');
do $$begin
  perform public.security_history();
  raise exception 'unexpected reader access';
exception when insufficient_privilege then null; end $$;
select pg_temp.switch_ctx('authenticated','a1000000-0000-4000-8900-000000000001');
do $$begin
  perform public.security_history();
  raise exception 'unexpected reader access';
exception when insufficient_privilege then null; end $$;
select pg_temp.switch_ctx('authenticated','a3000000-0000-4000-8900-000000000001');
do $$begin
  perform public.security_history();
  raise exception 'unexpected reader access';
exception when insufficient_privilege then null; end $$;
select pg_temp.switch_ctx('authenticated','a2000000-0000-4000-8900-000000000002');
do $$begin
  perform public.security_history();
  raise exception 'unexpected reader access';
exception when insufficient_privilege then null; end $$;
select pg_temp.switch_ctx('authenticated','a2000000-0000-4000-8900-000000000001');
select count(*) from public.admin_set_account_active('a2000000-0000-4000-8900-000000000002',true);
select count(*) from public.admin_set_verified_owner('a1000000-0000-4000-8900-000000000001',true);
select count(*) from public.admin_set_verified_owner('a1000000-0000-4000-8900-000000000001',false);
select decision from public.review_property_verification('d1000000-0000-4000-8900-000000000001','c1000000-0000-4000-8900-000000000001','approved','Synthetic review');
select decision from public.review_property_verification('d1000000-0000-4000-8900-000000000002','c1000000-0000-4000-8900-000000000002','rejected','Synthetic review');
select decision from public.review_property_verification('d1000000-0000-4000-8900-000000000003','c1000000-0000-4000-8900-000000000003','changes_requested','Synthetic review');
select decision from public.review_property_verification('d1000000-0000-4000-8900-000000000004','c1000000-0000-4000-8900-000000000004','suspended','Synthetic review');
update public.properties set is_available=false where slug='phase3a-approve-property';
update public.properties set is_available=true where slug='phase3a-approve-property';
update public.properties set archived_at=now(),is_available=false where slug='phase3a-reject-property';
update public.properties set archived_at=null where slug='phase3a-reject-property';
update public.reports set status='under_review' where reporter_id='a3000000-0000-4000-8900-000000000001';
update public.reports set resolution_notes='private fixture' where reporter_id='a3000000-0000-4000-8900-000000000001';
update public.support_tickets set status='resolved' where sender_id='a3000000-0000-4000-8900-000000000001';
select pg_temp.switch_ctx('authenticated','a3000000-0000-4000-8900-000000000001');
insert into public.support_messages(ticket_id,sender_id,body)
select id,auth.uid(),'Follow up' from public.support_tickets where sender_id=auth.uid();
select pg_temp.switch_ctx('authenticated','a2000000-0000-4000-8900-000000000001');
insert into public.cities(name,slug ,state) values('Audit sample','audit-sample','Gujarat');
update public.cities set is_active=false where slug='audit-sample';
update public.cities set is_active=false where slug='audit-sample';
delete from public.cities where slug='audit-sample';
insert into public.colleges(name,slug,locality,city_id) values('Audit sample','audit-sample','Area','b1000000-0000-4000-8900-000000000001');
update public.colleges set is_active=false where slug='audit-sample';
update public.colleges set is_active=false where slug='audit-sample';
delete from public.colleges where slug='audit-sample';
insert into public.amenities(name,slug) values('Audit sample','audit-sample');
update public.amenities set is_active=false where slug='audit-sample';
update public.amenities set is_active=false where slug='audit-sample';
delete from public.amenities where slug='audit-sample';
select pg_temp.switch_ctx('postgres');
select event_type,count(*) from hh_access.security_events where created_at>=now() group by 1 order by 1;
select pg_temp.expect(count(*)=27 and count(distinct event_type)=27 and count(distinct correlation_id)=26
  and bool_and(metadata::text not like '%private fixture%'))
from hh_access.security_events where created_at>=now();
select pg_temp.expect(actor_id='a2000000-0000-4000-8900-000000000001' and target_id='a2000000-0000-4000-8900-000000000002') from hh_access.security_events
where event_type='admin.user_suspended' and created_at>=now();
select pg_temp.expect(actor_id='a3000000-0000-4000-8900-000000000001' and actor_role='seeker') from hh_access.security_events
where event_type='support.reopened' and created_at>=now();

-- One review projection and one independent direct suspension in a single transaction.
savepoint separate_suspension;
select pg_temp.switch_ctx('authenticated','a2000000-0000-4000-8900-000000000001');
update public.properties set status='rejected' where slug='phase3a-stale-property';
update public.properties set status='suspended',is_available=false where slug='phase3a-stale-property';
update public.properties set is_available=false where slug='phase3a-stale-property';
select pg_temp.switch_ctx('postgres');
select pg_temp.expect(count(*)=2 and count(distinct correlation_id)=2
  and count(*) filter (where metadata ? 'verification_id')=1
  and count(*) filter (where metadata='{"from":"rejected","to":"suspended"}')=1
  and bool_and(actor_id='a2000000-0000-4000-8900-000000000001'))
from hh_access.security_events where event_type='property.suspended'
  and target_id='c1000000-0000-4000-8900-000000000004';
rollback to separate_suspension;

savepoint historical_identity;
insert into auth.users(id,email,raw_user_meta_data)
values('a9999999-0000-4000-8900-000000000001','temporary@example.invalid','{"role":"owner","full_name":"Audit Fixture","display_name":"Audit Fixture"}');
set local role service_role;
select public.record_security_event(gen_random_uuid(),'auth.login_succeeded','SUCCESS',
  'a9999999-0000-4000-8900-000000000001','a9999999-0000-4000-8900-000000000001',gen_random_uuid(),'{}');
reset role;
delete from auth.users where id='a9999999-0000-4000-8900-000000000001';
select pg_temp.expect(not exists(select from auth.users where id='a9999999-0000-4000-8900-000000000001'));
select pg_temp.switch_ctx('authenticated','a2000000-0000-4000-8900-000000000001');
select pg_temp.expect(exists(select from public.security_history(100,now(),clock_timestamp()+interval '1 second')
  where actor_hint='a9999999' and target_hint='a9999999' and event_type='auth.login_succeeded'));
rollback to historical_identity;

-- Equal timestamp fixture and injected storage failure inside this rolled back test only.
update hh_access.security_events set created_at=now() where created_at>=now();
alter table hh_access.security_events add constraint forced_failure check(false) not valid;
select pg_temp.switch_ctx('authenticated','a2000000-0000-4000-8900-000000000001');
do $$ declare cursor_id uuid; next_id uuid;
begin
  begin
    insert into public.amenities(name,slug) values('Must roll back','must-rollback');
    raise exception 'audit failure did not block mutation';
  exception when check_violation then null; end;
  perform pg_temp.expect(not exists(select from public.amenities where slug='must-rollback'));
  select id into cursor_id from public.security_history(1,now(),now()+interval '1 minute');
  select id into next_id from public.security_history(1,now(),now()+interval '1 minute',now(),cursor_id);
  perform pg_temp.expect(next_id<cursor_id);
  begin perform public.security_history(1,now()-interval '367 days',now()); raise exception 'wide window'; exception when invalid_parameter_value then null; end;
  begin perform public.security_history(0); raise exception 'zero size'; exception when invalid_parameter_value then null; end;
  begin perform public.security_history(101); raise exception 'unbounded'; exception when invalid_parameter_value then null; end;
  begin perform public.security_history(1,now(),now()-interval '1 day'); raise exception 'bad dates'; exception when invalid_parameter_value then null; end;
end $$;
select pg_temp.switch_ctx('postgres');
select pg_temp.expect(count(*)=27) from hh_access.security_events where created_at=now();
rollback;
