begin;

create table hh_access.property_reviews (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  seeker_id uuid not null references public.profiles(id) on delete cascade,
  visit_id uuid not null references public.property_visits(id) on delete cascade,
  attended boolean not null check (attended),
  rating smallint not null check (rating between 1 and 5),
  body text not null check (char_length(body) between 20 and 1000),
  status text not null default 'pending' check (status in ('pending','published','rejected','hidden','withdrawn')),
  published_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (seeker_id, property_id)
);
create index property_reviews_public_idx on hh_access.property_reviews(property_id, published_at desc, id desc) where status = 'published';
create index property_reviews_status_idx on hh_access.property_reviews(status, updated_at desc, id desc);
create index property_reviews_visit_idx on hh_access.property_reviews(visit_id);
create index property_visits_review_idx on public.property_visits(seeker_id, property_id, scheduled_end desc)
  where status in ('confirmed', 'completed');

create table hh_access.review_replies (
  review_id uuid primary key references hh_access.property_reviews(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  status text not null default 'pending' check (status in ('pending','published','rejected','hidden')),
  updated_at timestamptz not null default now()
);
create index review_replies_status_idx on hh_access.review_replies(status, updated_at desc);

create table hh_access.review_reports (
  id uuid primary key default gen_random_uuid(),
  review_id uuid not null references hh_access.property_reviews(id) on delete cascade,
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  category text not null check (category in ('spam','misleading','harassment','personal_information','unrelated','incentivized','other')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create unique index review_reports_open_idx on hh_access.review_reports(reporter_id,review_id) where resolved_at is null;
create index review_reports_rate_idx on hh_access.review_reports(reporter_id,created_at desc);
create index review_reports_queue_idx on hh_access.review_reports(created_at,id) where resolved_at is null;

create table hh_access.review_moderation (
  id bigint generated always as identity primary key,
  review_id uuid not null references hh_access.property_reviews(id) on delete cascade,
  moderator_id uuid references public.profiles(id) on delete set null,
  subject text not null check (subject in ('review','reply','report')),
  decision text not null,
  reason text not null check (char_length(reason) between 5 and 500),
  created_at timestamptz not null default now()
);
create index review_moderation_latest_idx on hh_access.review_moderation(review_id,id desc);

alter table hh_access.property_reviews enable row level security;
alter table hh_access.review_replies enable row level security;
alter table hh_access.review_reports enable row level security;
alter table hh_access.review_moderation enable row level security;
revoke all on table hh_access.property_reviews,hh_access.review_replies,hh_access.review_reports,hh_access.review_moderation from public,anon,authenticated,service_role;

alter table public.notifications drop constraint chk_notifications_type;
alter table public.notifications add constraint chk_notifications_type check (type in (
  'inquiry_received','message_received','listing_approved','listing_rejected','listing_suspended',
  'report_update','price_drop','availability_alert','visit_update','visit_reminder','system',
  'review_pending','review_decision','review_published','review_reply_published','review_report_resolved'
));

create function hh_access.review_listing_public(p_id uuid) returns boolean
language sql stable set search_path = '' as $$
  select exists (
    select from public.properties p join public.profiles owner on owner.id=p.owner_id
    where p.id=p_id and p.status='approved' and p.is_available and p.archived_at is null
      and owner.is_active and owner.deleted_at is null and public.property_has_available_room(p.id)
  )
$$;

create view hh_access.eligible_published_reviews as
select r.id,r.property_id,r.rating,r.body,r.published_at,p.owner_id
from hh_access.property_reviews r
join public.property_visits v on v.id=r.visit_id and v.property_id=r.property_id and v.seeker_id=r.seeker_id
join public.profiles seeker on seeker.id=r.seeker_id
join public.properties p on p.id=r.property_id
where r.status='published' and r.published_at is not null and r.attended
  and seeker.role='seeker' and seeker.is_active and seeker.deleted_at is null
  and v.status in ('confirmed','completed') and v.scheduled_end <= now()
  and hh_access.review_listing_public(r.property_id);
revoke all on hh_access.eligible_published_reviews from public,anon,authenticated,service_role;

create function public.list_property_rating_summaries(p_ids uuid[]) returns table (
  property_id uuid, average numeric, review_count bigint, distribution bigint[]
)
language sql stable security definer set search_path='' as $$
  select r.property_id,round(avg(r.rating),1),count(*),
    array[count(*) filter(where r.rating=1),count(*) filter(where r.rating=2),count(*) filter(where r.rating=3),
      count(*) filter(where r.rating=4),count(*) filter(where r.rating=5)]
  from hh_access.eligible_published_reviews r
  where r.property_id in (select unnest(p_ids[1:60]))
  group by r.property_id
$$;

create function public.list_public_property_reviews(p_property uuid,p_page integer default 1) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare v_items jsonb; v_summary jsonb;
begin
  if not hh_access.review_listing_public(p_property) then
    return jsonb_build_object('summary',null,'items','[]'::jsonb);
  end if;
  select to_jsonb(s) into v_summary from public.list_property_rating_summaries(array[p_property]) s;
  select coalesce(jsonb_agg(to_jsonb(row_item) order by row_item.published_at desc,row_item.id desc),'[]'::jsonb)
    into v_items from (
      select r.id,r.rating,r.body,r.published_at,q.body as reply
      from hh_access.eligible_published_reviews r
      left join hh_access.review_replies q on q.review_id=r.id and q.owner_id=r.owner_id and q.status='published'
      where r.property_id=p_property
      order by r.published_at desc,r.id desc
      limit 10 offset ((least(greatest(coalesce(p_page,1),1),1000)-1)*10)
    ) row_item;
  return jsonb_build_object('summary',v_summary,'items',v_items);
end $$;

create function hh_access.review_notify(p_recipient uuid,p_type text,p_title text,p_body text,p_id uuid)
returns void language sql set search_path='' as $$
  insert into public.notifications(user_id,type,title,body,entity_id)
  select p_recipient,p_type,p_title,p_body,p_id
  where exists (select from public.profiles p where p.id=p_recipient and p.is_active and p.deleted_at is null)
$$;

create function public.manage_property_review(
  p_operation text,p_target uuid,p_rating integer default null,p_body text default null,
  p_attended boolean default null,p_choice text default null
) returns uuid
language plpgsql security definer set search_path='' as $$
declare
  v_actor uuid := auth.uid();
  v_role text;
  v_owner uuid;
  v_visit uuid;
  v_review hh_access.property_reviews%rowtype;
  v_reply hh_access.review_replies%rowtype;
  v_report hh_access.review_reports%rowtype;
  v_status text;
  v_text text := regexp_replace(p_body,'^[[:space:]]+|[[:space:]]+$','','g');
  v_moderator uuid;
  v_subject text;
begin
  if public.hh_session_active() is not true then raise insufficient_privilege; end if;
  select role into v_role from public.profiles where id=v_actor and is_active and deleted_at is null;
  if v_role is null then raise insufficient_privilege; end if;
  -- The private require_recent_admin wrapper is owned by supabase_admin.
  -- Enforce the same checks through the granted predicates at this boundary.
  if p_operation in ('moderate_review','moderate_reply','resolve_report')
    and (public.is_admin() is not true or public.account_security_recent() is not true)
  then raise insufficient_privilege; end if;

  if p_operation='submit' then
    if v_role <> 'seeker' then raise insufficient_privilege; end if;
    if p_attended is not true or p_rating is null or p_rating not between 1 and 5
      or v_text is null or char_length(v_text) not between 20 and 1000 then
      raise exception using errcode='22023',message='Provide a rating, review text and attendance confirmation';
    end if;
    if not hh_access.review_listing_public(p_target) then raise insufficient_privilege; end if;
    select id into v_visit from public.property_visits
    where property_id=p_target and seeker_id=v_actor and status in ('confirmed','completed') and scheduled_end<=now()
    order by scheduled_end desc,id desc limit 1 for share;
    if not found then raise insufficient_privilege; end if;
    insert into hh_access.property_reviews(property_id,seeker_id,visit_id,attended,rating,body)
      values(p_target,v_actor,v_visit,true,p_rating,v_text) returning * into v_review;

  elsif p_operation='resolve_report' then
    select * into v_report from hh_access.review_reports where id=p_target and resolved_at is null for update;
    if not found then raise insufficient_privilege; end if;
    if v_text is null or char_length(v_text) not between 5 and 500 then raise invalid_parameter_value; end if;
    update hh_access.review_reports set resolved_at=now() where id=p_target;
    insert into hh_access.review_moderation(review_id,moderator_id,subject,decision,reason)
      values(v_report.review_id,v_actor,'report','resolved',v_text);
    perform hh_access.review_notify(v_report.reporter_id,'review_report_resolved','Review report resolved','A moderator reviewed your report.',v_report.review_id);
    return v_report.review_id;

  else
    select * into v_review from hh_access.property_reviews where id=p_target for update;
    if not found then raise insufficient_privilege; end if;
    select owner_id into v_owner from public.properties where id=v_review.property_id for share;

    case p_operation
    when 'edit' then
      if v_role <> 'seeker' or v_actor <> v_review.seeker_id or v_review.status not in ('pending','published','rejected')
        or not hh_access.review_listing_public(v_review.property_id)
        or not exists(select from public.property_visits v where v.id=v_review.visit_id and v.seeker_id=v_actor
          and v.property_id=v_review.property_id and v.status in ('confirmed','completed') and v.scheduled_end<=now()) then
        raise insufficient_privilege;
      end if;
      if p_attended is not true or p_rating is null or p_rating not between 1 and 5
        or v_text is null or char_length(v_text) not between 20 and 1000 then raise invalid_parameter_value; end if;
      if v_review.rating=p_rating and v_review.body=v_text then return v_review.id; end if;
      update hh_access.property_reviews set rating=p_rating,body=v_text,status='pending',updated_at=now() where id=p_target;

    when 'withdraw' then
      if v_role <> 'seeker' or v_actor <> v_review.seeker_id then raise insufficient_privilege; end if;
      update hh_access.property_reviews set status='withdrawn',updated_at=now() where id=p_target and status<>'withdrawn';

    when 'reply' then
      if v_role <> 'owner' or v_owner is distinct from v_actor
        or not exists(select from hh_access.eligible_published_reviews where id=p_target) then raise insufficient_privilege; end if;
      if v_text is null or char_length(v_text) not between 1 and 500 then raise invalid_parameter_value; end if;
      select * into v_reply from hh_access.review_replies where review_id=p_target;
      if v_reply.status='hidden' then raise insufficient_privilege; end if;
      if v_reply.owner_id=v_actor and v_reply.body=v_text then return v_review.id; end if;
      insert into hh_access.review_replies(review_id,owner_id,body) values(p_target,v_actor,v_text)
      on conflict (review_id) do update set owner_id=v_actor,body=v_text,status='pending',updated_at=now();

    when 'report' then
      if not exists(select from hh_access.eligible_published_reviews where id=p_target) then raise insufficient_privilege; end if;
      if p_choice is null or p_choice not in ('spam','misleading','harassment','personal_information','unrelated','incentivized','other')
        then raise invalid_parameter_value; end if;
      perform pg_advisory_xact_lock(hashtextextended('hh:review-reports:' || v_actor::text,0));
      if (select count(*) from hh_access.review_reports where reporter_id=v_actor and created_at>now()-interval '1 hour') >= 5 then
        raise exception using errcode='P0001',message='Review report limit reached';
      end if;
      insert into hh_access.review_reports(review_id,reporter_id,category) values(p_target,v_actor,p_choice);

    when 'moderate_review', 'moderate_reply' then
        if v_text is null or char_length(v_text) not between 5 and 500 then raise invalid_parameter_value; end if;
      v_subject := 'review';
      v_status := v_review.status;
      if p_operation='moderate_reply' then
        select * into v_reply from hh_access.review_replies where review_id=p_target;
        if not found or v_reply.owner_id is distinct from v_owner then raise insufficient_privilege; end if;
        v_subject := 'reply';
        v_status := v_reply.status;
      end if;
      v_status := case
        when v_status='pending' and p_choice='approve' then 'published'
        when v_status='pending' and p_choice='reject' then 'rejected'
        when v_status='published' and p_choice='hide' then 'hidden'
        when v_status='hidden' and p_choice='restore' then 'published'
      end;
      if v_status is null then raise invalid_parameter_value; end if;
      if v_subject='review' then
        update hh_access.property_reviews set status=v_status,
          published_at=case when v_status='published' then coalesce(published_at,now()) else published_at end,
          updated_at=now() where id=p_target;
        if p_choice in ('approve','reject') then
          perform hh_access.review_notify(v_review.seeker_id,'review_decision','Review moderation update',
            case when p_choice='approve' then 'Your review was approved.' else 'Your review was rejected.' end,p_target);
        end if;
        if p_choice='approve' and v_review.published_at is null then
          perform hh_access.review_notify(v_owner,'review_published','New property review','A visit-based review was approved.',p_target);
        end if;
      else
        if v_status='published' and not exists(select from hh_access.eligible_published_reviews where id=p_target) then
          raise insufficient_privilege;
        end if;
        update hh_access.review_replies set status=v_status,updated_at=now() where review_id=p_target;
        if p_choice='approve' then
          perform hh_access.review_notify(v_review.seeker_id,'review_reply_published','New reply to your review','The property owner replied to your visit-based review.',p_target);
        end if;
      end if;
      insert into hh_access.review_moderation(review_id,moderator_id,subject,decision,reason)
        values(p_target,v_actor,v_subject,p_choice,v_text);

    else raise invalid_parameter_value;
    end case;
  end if;

  if p_operation in ('submit','edit','reply') then
    for v_moderator in select id from public.profiles where role='admin' and is_active and deleted_at is null loop
      perform hh_access.review_notify(v_moderator,'review_pending','Review moderation needed',
        case when p_operation='reply' then 'An owner reply is waiting for moderation.' else 'A visit-based review is waiting for moderation.' end,v_review.id);
    end loop;
  end if;
  return v_review.id;
end $$;

create function public.list_portal_property_reviews(p_queue text default 'all',p_page integer default 1) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare v_actor uuid := auth.uid(); v_role text;
  v_offset integer := (least(greatest(coalesce(p_page,1),1),1000)-1)*20;
  v_items jsonb;
  v_eligible jsonb := '[]'::jsonb;
begin
  if public.hh_session_active() is not true then raise insufficient_privilege; end if;
  select role into v_role from public.profiles where id=v_actor and is_active and deleted_at is null;
  if v_role='admin' then
    if public.is_admin() is not true then raise insufficient_privilege; end if;
  elsif v_role is null or v_role not in ('seeker','owner') then raise insufficient_privilege;
  end if;

  if v_role='seeker' then
    select coalesce(jsonb_agg(to_jsonb(e)),'[]'::jsonb) into v_eligible from (
      select p.id as property_id,p.title from public.properties p
      where exists (select from public.property_visits v where v.property_id=p.id and v.seeker_id=v_actor
        and v.status in ('confirmed','completed') and v.scheduled_end<=now())
      and not exists (select from hh_access.property_reviews r where r.property_id=p.id and r.seeker_id=v_actor)
      and hh_access.review_listing_public(p.id)
      order by p.title,p.id limit 21 offset v_offset
    ) e;
  end if;

  select coalesce(jsonb_agg(to_jsonb(item) order by item.updated_at desc,item.id desc),'[]'::jsonb) into v_items
  from (
    select r.id,r.property_id,p.title,r.rating,r.body,r.status,r.updated_at,
      case when v_role='admin' or (v_role='owner' and q.owner_id=v_actor) or
         (q.owner_id=p.owner_id and q.status='published' and exists(select from hh_access.eligible_published_reviews e where e.id=r.id))
         then q.body end as reply,
      case when v_role='admin' or (v_role='owner' and q.owner_id=v_actor) then q.status end as reply_status,
      case when v_role='owner' then (select to_jsonb(s) from public.list_property_rating_summaries(array[r.property_id]) s) end as summary,
      case when v_role='admin' then (select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from (
        select rr.id,rr.category,rr.created_at from hh_access.review_reports rr
        where rr.review_id=r.id and rr.resolved_at is null order by rr.created_at,rr.id limit 20
      ) x) end as reports,
      case when v_role='admin' or v_role='seeker' then (select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from (
        select m.subject,m.decision,m.reason,m.created_at from hh_access.review_moderation m
        where m.review_id=r.id and (v_role='admin' or m.subject='review') order by m.id desc limit 10
      ) x) end as history,
      exists(select from hh_access.eligible_published_reviews e where e.id=r.id) as is_public
    from hh_access.property_reviews r join public.properties p on p.id=r.property_id
    left join hh_access.review_replies q on q.review_id=r.id
    where (v_role='seeker' and r.seeker_id=v_actor)
       or (v_role='owner' and p.owner_id=v_actor and exists(select from hh_access.eligible_published_reviews e where e.id=r.id))
       or (v_role='admin' and (
         p_queue='all' or (p_queue='pending' and r.status='pending') or (p_queue='replies' and q.status='pending') or
         (p_queue='reports' and exists(select from hh_access.review_reports rr where rr.review_id=r.id and rr.resolved_at is null))
       ))
    order by r.updated_at desc,r.id desc limit 21 offset v_offset
  ) item;
  return jsonb_build_object('items',v_items,'eligible',v_eligible);
end $$;

revoke all on function hh_access.review_listing_public(uuid),hh_access.review_notify(uuid,text,text,text,uuid) from public,anon,authenticated,service_role;
revoke all on function public.list_property_rating_summaries(uuid[]),public.list_public_property_reviews(uuid,integer),
  public.manage_property_review(text,uuid,integer,text,boolean,text),public.list_portal_property_reviews(text,integer)
  from public,anon,authenticated,service_role;
grant execute on function public.list_property_rating_summaries(uuid[]),public.list_public_property_reviews(uuid,integer) to anon,authenticated;
grant execute on function public.manage_property_review(text,uuid,integer,text,boolean,text),public.list_portal_property_reviews(text,integer) to authenticated;

commit;
