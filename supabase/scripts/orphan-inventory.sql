-- Operator-only dry run. Counts only, never names or object deletion.
begin read only;
select o.bucket_id, count(*) as unlinked_older_than_seven_days
from storage.objects o
where o.created_at < now() - interval '7 days'
and ((o.bucket_id='property-images' and not exists
 (select from public.property_images i where i.storage_path=o.name))
or (o.bucket_id='verification-evidence' and not exists
 (select from public.verification_records v where o.name=any(v.evidence_storage_paths))))
group by o.bucket_id;
rollback;
