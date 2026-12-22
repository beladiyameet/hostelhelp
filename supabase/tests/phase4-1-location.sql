-- Run on a disposable Phase 4.1 database. All fixture writes roll back.
begin;
create function pg_temp.check_it(p boolean,label text) returns void language plpgsql as $$
begin if p is not true then raise exception 'Phase 4.1: %',label; end if; end $$;
insert into auth.users(id,email,raw_user_meta_data) values
('a1000000-0000-4000-8000-000000000001','admin41@example.invalid','{"role":"owner","full_name":"Map Admin"}'),
('a1000000-0000-4000-8000-000000000002','owner41@example.invalid','{"role":"owner","full_name":"Map Owner"}'),
('a1000000-0000-4000-8000-000000000003','other41@example.invalid','{"role":"owner","full_name":"Other Owner"}');
update public.profiles set role='admin' where id='a1000000-0000-4000-8000-000000000001';
insert into auth.sessions(id,user_id,created_at) values ('e1000000-0000-4000-8000-000000000001','a1000000-0000-4000-8000-000000000001',now()),('e1000000-0000-4000-8000-000000000002','a1000000-0000-4000-8000-000000000002',now()),('e1000000-0000-4000-8000-000000000003','a1000000-0000-4000-8000-000000000003',now());
insert into public.cities(id,name,slug,state) values ('b1000000-0000-4000-8000-000000000001','Map City','map-qa','Gujarat');
insert into public.colleges(id,city_id,name,slug,locality,latitude,longitude) values
 ('b2000000-0000-4000-8000-000000000001','b1000000-0000-4000-8000-000000000001','QA College','map-qa-college','Campus',21.17,72.83);
insert into public.properties(id,owner_id,city_id,nearby_college_id,title,slug,description,property_type,gender_policy,locality,address_line,status)
 values('c1000000-0000-4000-8000-000000000001','a1000000-0000-4000-8000-000000000002','b1000000-0000-4000-8000-000000000001','b2000000-0000-4000-8000-000000000001','Synthetic place','synthetic-map','Synthetic listing for maps only','hostel','co_ed','Test Area','Test Address','pending');
insert into public.room_options(property_id,label,room_type,sharing_capacity,monthly_rent_inr,security_deposit_inr,total_beds,available_beds,is_available)
values('c1000000-0000-4000-8000-000000000001','Twin room','twin_sharing',2,5000,5000,4,4,true);
insert into public.property_images(property_id,storage_path,is_cover,sort_order)
values('c1000000-0000-4000-8000-000000000001','a1000000-0000-4000-8000-000000000002/c1000000-0000-4000-8000-000000000001/photo.jpg',true,1);
insert into public.verification_records(id,property_id,submitted_by,decision)
values('d1000000-0000-4000-8000-000000000001','c1000000-0000-4000-8000-000000000001','a1000000-0000-4000-8000-000000000002','pending');
select pg_temp.check_it(exists(select from pg_extension where extname='postgis'),'PostGIS installed');
select pg_temp.check_it((select count(*) from pg_indexes where schemaname='hh_access' and tablename='property_location' and indexdef like '%USING gist%')=2,'spatial indexes installed');
reset role;
set local role authenticated;
set local request.jwt.claims='{"role":"authenticated","sub":"a1000000-0000-4000-8000-000000000002","session_id":"e1000000-0000-4000-8000-000000000002","aal":"aal1"}';
do $$begin
 begin perform public.save_property_pin('c1000000-0000-4000-8000-000000000001',21,null,false); raise exception 'unpaired accepted'; exception when invalid_parameter_value then null; end;
 begin perform public.save_property_pin('c1000000-0000-4000-8000-000000000001','NaN',72,false); raise exception 'nonfinite accepted'; exception when check_violation then null; end;
 begin perform public.save_property_pin('c1000000-0000-4000-8000-000000000001',91,72,false); raise exception 'invalid latitude accepted'; exception when check_violation then null; end;
 begin perform public.review_property_pin('c1000000-0000-4000-8000-000000000001',1,true); raise exception 'owner self-reviewed'; exception when insufficient_privilege then null; end;
end $$;
select public.save_property_pin('c1000000-0000-4000-8000-000000000001',21.18,72.83,true);
select pg_temp.check_it(exists(select from public.read_property_pin('c1000000-0000-4000-8000-000000000001') where consent and not verified),'owner pin persisted privately');
reset role;
set local role authenticated;
set local request.jwt.claims='{"role":"authenticated","sub":"a1000000-0000-4000-8000-000000000003","session_id":"e1000000-0000-4000-8000-000000000003","aal":"aal1"}';
do $$begin
 begin perform public.read_property_pin('c1000000-0000-4000-8000-000000000001'); raise exception 'cross-owner read'; exception when insufficient_privilege then null; end;
 begin perform public.save_property_pin('c1000000-0000-4000-8000-000000000001',21,72,true); raise exception 'cross-owner write'; exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role anon;
set local request.jwt.claims='{"role":"anon"}';
select pg_temp.check_it(not exists(select from public.published_property_pin('c1000000-0000-4000-8000-000000000001')),'hidden pending pin');
reset role;
set local role authenticated;
set local request.jwt.claims='{"role":"authenticated","sub":"a1000000-0000-4000-8000-000000000001","session_id":"e1000000-0000-4000-8000-000000000001","aal":"aal1"}';
update public.colleges set location_verified=true where id='b2000000-0000-4000-8000-000000000001';
select decision from public.review_property_verification('d1000000-0000-4000-8000-000000000001','c1000000-0000-4000-8000-000000000001','approved');
reset role;
set local role anon;
set local request.jwt.claims='{"role":"anon"}';
select pg_temp.check_it(exists(select from public.public_property_listings where id='c1000000-0000-4000-8000-000000000001' and latitude is null),'unverified pin does not remove normal result');
select pg_temp.check_it(public.public_college_distance('c1000000-0000-4000-8000-000000000001',null) is null,'unverified distance hidden');
select pg_temp.check_it(not exists(select from public.geo_listing_search(null,null,null,'{}','map-qa-college',5) where id='c1000000-0000-4000-8000-000000000001'),'unverified radius hidden');
reset role;
set local role authenticated;
set local request.jwt.claims='{"role":"authenticated","sub":"a1000000-0000-4000-8000-000000000001","session_id":"e1000000-0000-4000-8000-000000000001","aal":"aal1"}';
select pg_temp.check_it(set_config('phase41.review_revision',(select revision::text from public.read_property_pin('c1000000-0000-4000-8000-000000000001')),true) is not null,'capture review revision');
select public.review_property_pin('c1000000-0000-4000-8000-000000000001',(select revision from public.read_property_pin('c1000000-0000-4000-8000-000000000001')),true);
reset role;
set local role anon;
set local request.jwt.claims='{"role":"anon"}';
select pg_temp.check_it(exists(select from public.published_property_pin('c1000000-0000-4000-8000-000000000001') where latitude=21.18),'verified consented pin visible');
select pg_temp.check_it(public.public_college_distance('c1000000-0000-4000-8000-000000000001',null) between 1.08 and 1.13,'known straight-line distance');
select pg_temp.check_it(not exists(select from public.geo_listing_search(null,null,null,'{}','map-qa-college',1) where id='c1000000-0000-4000-8000-000000000001'),'outside 1 km');
select pg_temp.check_it(exists(select from public.geo_listing_search('twin_sharing',4500,5500,'{}','map-qa-college',3) where id='c1000000-0000-4000-8000-000000000001'),'within 3 km with room filters');
select pg_temp.check_it(exists(select from public.geo_listing_search(null,null,null,'{}','map-qa-college',5,21,72,22,73) where id='c1000000-0000-4000-8000-000000000001'),'within 5 km and bounds');
select pg_temp.check_it(not exists(select from public.geo_listing_search(null,null,null,'{}',null,null,20,72,21,73) where id='c1000000-0000-4000-8000-000000000001'),'outside bounds');
select pg_temp.check_it(exists(select from public.properties where id='c1000000-0000-4000-8000-000000000001' and latitude is null and longitude is null),'legacy base fields empty');
do $$begin
 begin perform public.geo_listing_search(null,null,null,'{}','map-qa-college',2); raise exception 'invalid radius accepted'; exception when invalid_parameter_value then null; end;
 begin perform public.geo_listing_search(null,null,null,'{}',null,null,20,73,21,72); raise exception 'invalid bounds accepted'; exception when invalid_parameter_value then null; end;
end $$;
reset role;
set local role authenticated;
set local request.jwt.claims='{"role":"authenticated","sub":"a1000000-0000-4000-8000-000000000002","session_id":"e1000000-0000-4000-8000-000000000002","aal":"aal1"}';
select public.save_property_pin('c1000000-0000-4000-8000-000000000001',21.18,72.83,false);
reset role;
set local role anon;
set local request.jwt.claims='{"role":"anon"}';
select pg_temp.check_it(not exists(select from public.published_property_pin('c1000000-0000-4000-8000-000000000001')) and public.public_college_distance('c1000000-0000-4000-8000-000000000001',null) is null,'withdrawal immediately hides pin and distance');
reset role;
set local role authenticated;
set local request.jwt.claims='{"role":"authenticated","sub":"a1000000-0000-4000-8000-000000000002","session_id":"e1000000-0000-4000-8000-000000000002","aal":"aal1"}';
select public.save_property_pin('c1000000-0000-4000-8000-000000000001',21.19,72.83,true);
select pg_temp.check_it(exists(select from public.read_property_pin('c1000000-0000-4000-8000-000000000001') where not verified),'coordinate change invalidates review');
reset role;
set local request.jwt.claims='{}';
select pg_temp.check_it(not has_table_privilege('anon','hh_access.property_location','SELECT'),'private table has no anonymous select');
select pg_temp.check_it(not has_table_privilege('authenticated','hh_access.property_location','SELECT,UPDATE,INSERT,DELETE'),'private table has no authenticated DML');
-- Older review forms cannot confirm a new pin.
set local role authenticated;
set local request.jwt.claims='{"role":"authenticated","sub":"a1000000-0000-4000-8000-000000000001","session_id":"e1000000-0000-4000-8000-000000000001","aal":"aal1"}';
do $$begin
 begin
  perform public.review_property_pin('c1000000-0000-4000-8000-000000000001',current_setting('phase41.review_revision')::bigint,true);
  raise exception 'stale pin revision accepted';
 exception when serialization_failure then null;
 end;
end $$;
reset role;
set local request.jwt.claims='{}';
-- The test role owns private test data. Keep business triggers active.
create temp table map_load_fixture as
select gen_random_uuid() id,gen_random_uuid() verification,n from generate_series(1,205) n;
insert into public.properties(id,owner_id,city_id,nearby_college_id,title,slug,description,property_type,gender_policy,locality,address_line,status)
select id,'a1000000-0000-4000-8000-000000000002','b1000000-0000-4000-8000-000000000001',
'b2000000-0000-4000-8000-000000000001','Map fixture '||n,'map-fixture-'||n,'Synthetic load fixture','hostel','co_ed','Test Area','Test Address','pending'
from map_load_fixture;
insert into public.room_options(property_id,label,room_type,sharing_capacity,monthly_rent_inr,security_deposit_inr,total_beds,available_beds,is_available)
select id,'Twin room','twin_sharing',2,5000,5000,4,4,true from map_load_fixture;
insert into public.property_images(property_id,storage_path,is_cover,sort_order)
select id,'a1000000-0000-4000-8000-000000000002/'||id||'/fixture.jpg',true,1 from map_load_fixture;
insert into public.verification_records(id,property_id,submitted_by,decision)
select verification,id,'a1000000-0000-4000-8000-000000000002','pending' from map_load_fixture;
grant select on map_load_fixture to authenticated;
set local role authenticated;
set local request.jwt.claims='{"role":"authenticated","sub":"a1000000-0000-4000-8000-000000000001","session_id":"e1000000-0000-4000-8000-000000000001","aal":"aal1"}';
do $$declare f record;begin
 for f in select * from map_load_fixture loop
  perform public.review_property_verification(f.verification,f.id,'approved');
 end loop;
end $$;
reset role;
set local request.jwt.claims='{}';
insert into hh_access.property_location(property_id,latitude,longitude,consent,verified)
select id,21.16+n/10000.0,72.83,true,true from map_load_fixture;
analyze hh_access.property_location;
set local role anon;
set local request.jwt.claims='{"role":"anon"}';
select pg_temp.check_it((select count(*) from public.geo_listing_search('twin_sharing',4500,5500,'{}','map-qa-college',3)
 where slug like 'map-fixture-%')=205,'exact spatial overflow count');
select pg_temp.check_it((select count(*) from (select id from public.geo_listing_search(null,null,null,'{}',null,null,21,72,22,73)
 where slug like 'map-fixture-%' order by published_at desc nulls last,starting_rent_inr,id limit 200) page)=200,'bounded map result');
select pg_temp.check_it((select count(*) from public.public_property_listings where slug='synthetic-map' or slug like 'map-fixture-%')=206,
 'normal grid includes uncapped and non-mappable listings');
reset role;
set local request.jwt.claims='{}';
set local enable_seqscan=off;
do $$declare plan json;begin
 execute 'explain (format json) select property_id from hh_access.property_location where consent and verified and extensions.st_dwithin(point, ''SRID=4326;POINT(72.83 21.17)''::extensions.geography, 20)' into plan;
 if plan::text not like '%property_location_spatial%' then raise exception 'Expected a selective geography GiST plan: %',plan; end if;
end $$;
delete from auth.sessions where id='e1000000-0000-4000-8000-000000000001';
set local role authenticated;
set local request.jwt.claims='{"role":"authenticated","sub":"a1000000-0000-4000-8000-000000000001","session_id":"e1000000-0000-4000-8000-000000000001","aal":"aal1"}';
do $$begin
 begin
   perform public.review_property_pin('c1000000-0000-4000-8000-000000000001',1,true);
   raise exception 'revoked administrator allowed to review location';
 exception when insufficient_privilege then null;
 end;
end $$;
rollback;
