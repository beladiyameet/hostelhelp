-- Disposable fixtures only. Run under psql with ON_ERROR_STOP.
begin;
insert into auth.users(id,email,raw_user_meta_data) values
('a1111111-0000-4000-8000-000000000001','a@phase2.invalid','{"role":"owner","full_name":"Admin Test","display_name":"Admin Test"}'),
('a1111111-0000-4000-8000-000000000002','o@phase2.invalid','{"role":"owner","full_name":"Owner Test","display_name":"Owner Test"}');
update public.profiles set role='admin' where id='a1111111-0000-4000-8000-000000000001';
insert into public.cities(id,name,slug,state,is_active) values ('b1111111-0000-4000-8000-000000000001','QA City','phase-two-city','Gujarat',true);
insert into public.properties(id,owner_id,city_id,title,slug,description,property_type,gender_policy,locality,address_line,status,is_verified,is_available)
values('c1111111-0000-4000-8000-000000000001','a1111111-0000-4000-8000-000000000002','b1111111-0000-4000-8000-000000000001','QA Stay','qa-phase-two','Disposable property description','hostel','co_ed','Test Area','Test Street','approved',true,true);
insert into public.room_options(property_id,label,room_type,sharing_capacity,monthly_rent_inr,security_deposit_inr,total_beds,available_beds,is_available)
values('c1111111-0000-4000-8000-000000000001','Test Room','twin_sharing',2,5000,5000,4,4,true);
insert into public.property_images(property_id,storage_path,is_cover,sort_order) values('c1111111-0000-4000-8000-000000000001','a1111111-0000-4000-8000-000000000002/c1111111-0000-4000-8000-000000000001/test.jpg',true,1);
create function pg_temp.check_state(ok boolean) returns void language plpgsql as $$begin if ok is not true then raise exception 'unexpected state'; end if; end$$;
set local role anon;
select pg_temp.check_state(exists(select from public.properties where slug='qa-phase-two'));
select pg_temp.check_state(public.is_public_property_image_object('property-images','a1111111-0000-4000-8000-000000000002/c1111111-0000-4000-8000-000000000001/test.jpg'));
reset role;
insert into auth.sessions(id,user_id,created_at)
select id,id,clock_timestamp() from auth.users where id in
('a1111111-0000-4000-8000-000000000001','a1111111-0000-4000-8000-000000000002');
set local role authenticated;
select set_config('request.jwt.claims', ('{"sub":"a1111111-0000-4000-8000-000000000001","role":"authenticated","session_id":"a1111111-0000-4000-8000-000000000001","aal":"aal1"}'::jsonb || jsonb_build_object('amr', jsonb_build_array(jsonb_build_object('method','password','timestamp',floor(extract(epoch from now()))::bigint))))::text,true) is not null;
do $$begin
  begin perform public.admin_set_account_active('a1111111-0000-4000-8000-000000000001',false,'Self test',true);
  raise exception 'self suspension'; exception when insufficient_privilege then null; end;
  begin perform public.admin_set_account_active('a1111111-0000-4000-8000-000000000002',false);
  raise exception 'missing reason'; exception when invalid_parameter_value then null; end;
end$$;
select count(*) from public.admin_set_account_active('a1111111-0000-4000-8000-000000000002',false,'Disposable test',true);
set local request.jwt.claims='{"sub":"a1111111-0000-4000-8000-000000000002","role":"authenticated","session_id":"a1111111-0000-4000-8000-000000000002","aal":"aal1"}';
select pg_temp.check_state(public.hh_access_status()->>'state'='suspended' and not exists(select from public.profiles));
set local role anon;
select pg_temp.check_state(not exists(select from public.properties where slug='qa-phase-two'));
select pg_temp.check_state(not public.is_public_property_image_object('property-images','a1111111-0000-4000-8000-000000000002/c1111111-0000-4000-8000-000000000001/test.jpg'));
set local role authenticated;
select set_config('request.jwt.claims', ('{"sub":"a1111111-0000-4000-8000-000000000001","role":"authenticated","session_id":"a1111111-0000-4000-8000-000000000001","aal":"aal1"}'::jsonb || jsonb_build_object('amr', jsonb_build_array(jsonb_build_object('method','password','timestamp',floor(extract(epoch from now()))::bigint))))::text,true) is not null;
select count(*) from public.admin_set_account_active('a1111111-0000-4000-8000-000000000002',true);
set local request.jwt.claims='{"sub":"a1111111-0000-4000-8000-000000000002","role":"authenticated","session_id":"a1111111-0000-4000-8000-000000000002","aal":"aal1"}';
select pg_temp.check_state(public.hh_access_status()->>'state'='reauth' and not exists(select from public.profiles));
reset role;
insert into auth.sessions(id,user_id,created_at) values ('d1111111-0000-4000-8000-000000000001','a1111111-0000-4000-8000-000000000002',clock_timestamp());
set local role authenticated;
select set_config('request.jwt.claims', ('{"sub":"a1111111-0000-4000-8000-000000000002","role":"authenticated","session_id":"d1111111-0000-4000-8000-000000000001"}'::jsonb || jsonb_build_object('amr', jsonb_build_array(jsonb_build_object('method','password','timestamp',floor(extract(epoch from now()))::bigint))))::text,true) is not null;
select pg_temp.check_state(public.hh_session_active() and exists(select from public.profiles where id=auth.uid()));
do $$begin
  for i in 1..5 loop
    perform public.create_support_ticket('account','Fixture '||i,'QA check');
  end loop;
  begin
    perform public.create_support_ticket('account','Fixture six','QA check');
    raise exception 'rate limit missing';
  exception when sqlstate 'P0429' then null; end;
end$$;
set local role anon;
select pg_temp.check_state(exists(select from public.properties where slug='qa-phase-two'));
rollback;
