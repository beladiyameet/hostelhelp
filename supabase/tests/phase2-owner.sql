-- Disposable fixtures only. Run under psql with ON_ERROR_STOP.
begin;
insert into auth.users(id,email,raw_user_meta_data) values
('a1111111-0000-4000-8000-000000000001','a@phase2.invalid','{"role":"owner","full_name":"Admin Test","display_name":"Admin Test"}'),
('a1111111-0000-4000-8000-000000000002','o@phase2.invalid','{"role":"owner","full_name":"Owner Test","display_name":"Owner Test"}');
update public.profiles set role='admin' where id='a1111111-0000-4000-8000-000000000001';
insert into public.cities(id,name,slug,state,is_active) values ('b1111111-0000-4000-8000-000000000001','QA City','phase-two-city','Gujarat',true);
insert into public.properties(id,owner_id,city_id,title,slug,description,property_type,gender_policy,locality,address_line,status,is_verified,is_available)
values('c1111111-0000-4000-8000-000000000001','a1111111-0000-4000-8000-000000000002','b1111111-0000-4000-8000-000000000001','QA Stay','qa-phase-two','Disposable property description','hostel','co_ed','Test Area','Test Street','draft',false,false);
insert into public.room_options(property_id,label,room_type,sharing_capacity,monthly_rent_inr,security_deposit_inr,total_beds,available_beds,is_available)
values('c1111111-0000-4000-8000-000000000001','Test Room','twin_sharing',2,5000,5000,4,4,true);
insert into storage.objects(bucket_id,name) values ('property-images','a1111111-0000-4000-8000-000000000002/c1111111-0000-4000-8000-000000000001/test.jpg');
insert into auth.sessions(id,user_id,created_at)
select id,id,clock_timestamp() from auth.users where id in
('a1111111-0000-4000-8000-000000000001','a1111111-0000-4000-8000-000000000002');
set local role authenticated;
set local request.jwt.claims='{"sub":"a1111111-0000-4000-8000-000000000002","role":"authenticated","session_id":"a1111111-0000-4000-8000-000000000002","aal":"aal1"}';
do $$
declare prop uuid:='c1111111-0000-4000-8000-000000000001'; photo text:=auth.uid()::text||'/'||prop::text||'/test.jpg'; a uuid;
begin
  a:=public.hh_register_photo(prop,photo,null,null,true,0);
  if a is distinct from public.hh_register_photo(prop,photo,null,null,true,0) then raise exception 'duplicate upload'; end if;
  begin
    perform public.hh_submit_property(prop,'Test Host',null,array['missing']);
    raise exception 'missing evidence accepted';
  exception when invalid_parameter_value then null; end;
  if not exists(select from public.properties where id=prop and status='draft') then raise exception 'partial write'; end if;
  perform public.hh_submit_property(prop,'Test Host',null,'{}');
  begin
    perform public.hh_submit_property(prop,'Test Host',null,'{}');
    raise exception 'duplicate submission';
  exception when serialization_failure then null; end;
  if (select count(*) from public.verification_records where property_id=prop)<>1 then raise exception 'wrong history'; end if;
end $$;
rollback;
