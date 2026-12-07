-- ============================================================================
-- HostelHelp - Phase 3.6 Completion: Scoped Public Property Image Storage Policy
-- Purpose:
--   Allow anonymous and authenticated visitors to read individual objects in
--   the private `property-images` bucket ONLY when:
--     1) The object belongs to bucket 'property-images'
--     2) Its folder structure matches {owner_id}/{property_id}/{filename}
--     3) A corresponding row exists in public.property_images
--     4) The associated property is currently publicly visible under the exact
--        approved-listing rules (status = 'approved', is_available = true,
--        archived_at IS NULL, and public.property_has_available_room(id))
--
-- Preserves:
--   - property-images bucket remains private (public = false)
--   - verification-evidence remains completely private
--   - Existing property_images_storage_select (owner/admin access) unchanged
-- ============================================================================

BEGIN;

CREATE OR REPLACE FUNCTION public.is_public_property_image_object(
    p_bucket_id text,
    p_object_name text
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT p_bucket_id = 'property-images'
       AND p_object_name IS NOT NULL
       AND pg_catalog.btrim(p_object_name) <> ''
       AND pg_catalog.array_length(storage.foldername(p_object_name), 1) = 2
       AND COALESCE(storage.filename(p_object_name), '') <> ''
       AND (storage.foldername(p_object_name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
       AND (storage.foldername(p_object_name))[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
       AND EXISTS (
           SELECT 1
           FROM public.property_images pi
           JOIN public.properties p
             ON p.id = pi.property_id
           WHERE pi.storage_path = p_object_name
             AND pi.property_id = ((storage.foldername(p_object_name))[2])::uuid
             AND p.owner_id = ((storage.foldername(p_object_name))[1])::uuid
             AND p.status = 'approved'
             AND p.is_available = true
             AND p.archived_at IS NULL
             AND public.property_has_available_room(p.id)
       );
$$;

REVOKE ALL ON FUNCTION public.is_public_property_image_object(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_public_property_image_object(text, text) TO anon, authenticated;

CREATE POLICY property_images_public_approved_storage_select ON storage.objects
    FOR SELECT TO anon, authenticated
    USING (
        bucket_id = 'property-images'
        AND public.is_public_property_image_object(bucket_id, name)
    );

COMMIT;
