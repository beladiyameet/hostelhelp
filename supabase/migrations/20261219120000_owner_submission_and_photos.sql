begin;
-- Both writes use the caller's RLS, column grants and existing guard triggers.
create function public.hh_submit_property(p_property uuid, p_brand text, p_notes text, p_paths text[])
returns uuid language plpgsql security invoker set search_path='' as $$
declare result uuid; actor uuid := auth.uid();
begin
  if public.hh_session_active() is not true then raise insufficient_privilege; end if;
  perform 1 from public.properties where id=p_property and owner_id=actor
    and archived_at is null and status in ('draft','rejected') for update;
  if not found then raise exception 'Listing changed. Reload before submitting.' using errcode='40001'; end if;
  if exists (select from unnest(p_paths) f where f is null
      or split_part(f,'/',1)<>actor::text or split_part(f,'/',2)<>p_property::text
      or not exists (select from storage.objects o where o.bucket_id='verification-evidence' and o.name=f))
  then raise exception 'Evidence unavailable' using errcode='22023'; end if;
  if p_brand is not null then
    if length(trim(p_brand)) < 2 then raise invalid_parameter_value; end if;
    update public.public_profiles set host_display_name=trim(p_brand) where id=actor;
    if not found then raise insufficient_privilege; end if;
  end if;
  update public.properties set status='pending' where id=p_property and owner_id=actor;
  if not found then raise insufficient_privilege; end if;
  insert into public.verification_records(property_id,submitted_by,evidence_notes,evidence_storage_paths)
    values(p_property,actor,p_notes,p_paths) returning id into result;
  return result;
end $$;

create function public.hh_register_photo(p_property uuid, p_path text, p_caption text, p_alt text,
  p_cover boolean, p_sort integer) returns uuid
language plpgsql security invoker set search_path='' as $$
declare result uuid; make_cover boolean;
begin
  perform 1 from public.properties where id=p_property and owner_id=auth.uid()
    and archived_at is null and status in ('draft','rejected') for update;
  if not found or split_part(p_path,'/',1)<>auth.uid()::text or split_part(p_path,'/',2)<>p_property::text
    or not exists(select from storage.objects where bucket_id='property-images' and name=p_path)
  then raise insufficient_privilege; end if;
  select id into result from public.property_images where property_id=p_property and storage_path=p_path;
  if found then return result; end if;
  make_cover := coalesce(p_cover,false) or not exists(select from public.property_images where property_id=p_property and is_cover);
  if make_cover then
    update public.property_images set is_cover=false where property_id=p_property and is_cover;
  end if;
  insert into public.property_images(property_id,storage_path,caption,alt_text,is_cover,sort_order)
    values(p_property,p_path,p_caption,p_alt,make_cover,coalesce(p_sort,(select count(*)::int from public.property_images where property_id=p_property)))
    returning id into result;
  return result;
end $$;
revoke all on function public.hh_submit_property(uuid,text,text,text[]),public.hh_register_photo(uuid,text,text,text,boolean,integer) from public,anon;
grant execute on function public.hh_submit_property(uuid,text,text,text[]),public.hh_register_photo(uuid,text,text,text,boolean,integer) to authenticated;
commit;
