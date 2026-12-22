-- Phase 3 Final Remediation (additive; do NOT apply to development without separate approval)
-- 1. F-03: Revoke unnecessary EXECUTE grants from anon/authenticated on 21 pure trigger functions.
--    Legitimate public boolean helpers (is_public_property_image_object, property_has_available_room) are preserved.
-- 2. Priority 2: Bounded, admin-only, privacy-safe suspicious-activity threshold evaluator
--    AND concurrency-safe automatic alert generation using existing hh_access.security_alerts.
--    NOTE: Ordinary upload validation failures (bad MIME, malformed PDF) share `upload.rejected`
--    with scanner rejections in the existing 52-event catalog, so repeated upload rejections are
--    classified as MEDIUM (threshold 5 / 10m) rather than HIGH confirmed malware. A dedicated
--    HIGH malware event requires extending the event catalog contract in a future release.

REVOKE EXECUTE ON FUNCTION
  public.create_conversation_after_inquiry_insert(),
  public.guard_inquiry_before_update(),
  public.guard_properties_before_insert(),
  public.guard_properties_before_update(),
  public.guard_property_images_before_delete(),
  public.guard_property_images_before_write(),
  public.guard_reports_before_write(),
  public.guard_support_messages_before_insert(),
  public.guard_verification_records_before_insert(),
  public.guard_verification_records_before_update(),
  public.handle_new_user(),
  public.handle_property_owner_transfer(),
  public.prevent_property_delete_with_history(),
  public.prevent_room_option_delete_with_inquiries(),
  public.protect_profiles_before_update(),
  public.sync_public_profile_from_profile(),
  public.sync_support_ticket_after_message(),
  public.update_conversation_after_message_insert(),
  public.validate_inquiry_before_insert(),
  public.validate_message_before_insert(),
  public.validate_room_options_before_write()
FROM PUBLIC, anon, authenticated;

-- Supporting index for bounded threshold window queries
CREATE INDEX IF NOT EXISTS security_events_type_outcome_created_idx
  ON hh_access.security_events (event_type, outcome, created_at DESC);

-- Read-only, administrator-only threshold signal evaluator with configurable safe-bounded thresholds.
CREATE OR REPLACE FUNCTION public.center_threshold_signals(
  p_window_end timestamptz DEFAULT now(),
  p_config jsonb DEFAULT '{}'::jsonb
) RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_end timestamptz := coalesce(p_window_end, now());
  v_cfg jsonb := coalesce(p_config, '{}'::jsonb);
  v_auth_thr integer := least(greatest(coalesce((v_cfg->>'failed_auth_threshold')::integer, 20), 1), 1000);
  v_deny_thr integer := least(greatest(coalesce((v_cfg->>'access_denial_threshold')::integer, 10), 1), 1000);
  v_upl_thr  integer := least(greatest(coalesce((v_cfg->>'upload_rejection_threshold')::integer, 5), 1), 1000);
  v_prov_thr integer := least(greatest(coalesce((v_cfg->>'provider_failure_threshold')::integer, 5), 1), 1000);
  v_failed_auth integer;
  v_access_denials integer;
  v_upload_rejections integer;
  v_provider_failures integer;
BEGIN
  IF public.is_admin() IS NOT TRUE THEN
    RAISE insufficient_privilege;
  END IF;

  SELECT count(*)::integer INTO v_failed_auth
  FROM hh_access.security_events
  WHERE event_type = 'auth.login_failed'
    AND created_at >= v_end - interval '5 minutes'
    AND created_at <= v_end;

  SELECT count(*)::integer INTO v_access_denials
  FROM hh_access.security_events
  WHERE outcome = 'DENIED'
    AND actor_id IS NOT NULL
    AND created_at >= v_end - interval '10 minutes'
    AND created_at <= v_end;

  SELECT count(*)::integer INTO v_upload_rejections
  FROM hh_access.security_events
  WHERE event_type = 'upload.rejected'
    AND created_at >= v_end - interval '10 minutes'
    AND created_at <= v_end;

  SELECT count(*)::integer INTO v_provider_failures
  FROM hh_access.security_events
  WHERE event_type IN ('auth.operation_unconfirmed', 'upload.scan_unavailable')
    AND created_at >= v_end - interval '10 minutes'
    AND created_at <= v_end;

  RETURN jsonb_build_object(
    'window_end', v_end,
    'signals', jsonb_build_array(
      jsonb_build_object(
        'id', 'aggregate_failed_auth_5m',
        'severity', 'MEDIUM',
        'window_minutes', 5,
        'threshold', v_auth_thr,
        'count', v_failed_auth,
        'triggered', v_failed_auth >= v_auth_thr
      ),
      jsonb_build_object(
        'id', 'attributable_access_denials_10m',
        'severity', 'MEDIUM',
        'window_minutes', 10,
        'threshold', v_deny_thr,
        'count', v_access_denials,
        'triggered', v_access_denials >= v_deny_thr
      ),
      jsonb_build_object(
        'id', 'repeated_upload_rejections_10m',
        'severity', 'MEDIUM',
        'window_minutes', 10,
        'threshold', v_upl_thr,
        'count', v_upload_rejections,
        'triggered', v_upload_rejections >= v_upl_thr
      ),
      jsonb_build_object(
        'id', 'confirmed_provider_failures_10m',
        'severity', 'HIGH',
        'window_minutes', 10,
        'threshold', v_prov_thr,
        'count', v_provider_failures,
        'triggered', v_provider_failures >= v_prov_thr
      )
    )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.center_threshold_signals(timestamptz, jsonb) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.center_threshold_signals(timestamptz, jsonb) TO authenticated;

-- Concurrency-safe automatic alert generator integrating with hh_access.security_alerts.
-- Requires recent admin reauthentication and uses transaction advisory lock + PK conflict guard.
CREATE OR REPLACE FUNCTION public.center_evaluate_and_flag_thresholds(
  p_window_end timestamptz DEFAULT now(),
  p_config jsonb DEFAULT '{}'::jsonb
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_eval jsonb;
  v_end timestamptz;
  v_sig jsonb;
  v_event_id uuid;
  v_inserted integer := 0;
  v_already integer := 0;
  v_flagged jsonb := '[]'::jsonb;
BEGIN
  PERFORM hh_access.require_recent_admin();
  -- Serialize concurrent evaluators within the same transaction
  PERFORM pg_advisory_xact_lock(hashtext('hh_access.threshold_alert_evaluator'));

  v_eval := public.center_threshold_signals(p_window_end, p_config);
  v_end := (v_eval->>'window_end')::timestamptz;

  FOR v_sig IN SELECT value FROM jsonb_array_elements(v_eval->'signals') LOOP
    IF (v_sig->>'triggered')::boolean IS NOT TRUE THEN
      CONTINUE;
    END IF;

    v_event_id := NULL;
    IF v_sig->>'id' = 'aggregate_failed_auth_5m' THEN
      SELECT id INTO v_event_id FROM hh_access.security_events
      WHERE event_type = 'auth.login_failed'
        AND created_at >= v_end - interval '5 minutes' AND created_at <= v_end
      ORDER BY created_at DESC, id DESC LIMIT 1;
    ELSIF v_sig->>'id' = 'attributable_access_denials_10m' THEN
      SELECT id INTO v_event_id FROM hh_access.security_events
      WHERE outcome = 'DENIED' AND actor_id IS NOT NULL
        AND created_at >= v_end - interval '10 minutes' AND created_at <= v_end
      ORDER BY created_at DESC, id DESC LIMIT 1;
    ELSIF v_sig->>'id' = 'repeated_upload_rejections_10m' THEN
      SELECT id INTO v_event_id FROM hh_access.security_events
      WHERE event_type = 'upload.rejected'
        AND created_at >= v_end - interval '10 minutes' AND created_at <= v_end
      ORDER BY created_at DESC, id DESC LIMIT 1;
    ELSIF v_sig->>'id' = 'confirmed_provider_failures_10m' THEN
      SELECT id INTO v_event_id FROM hh_access.security_events
      WHERE event_type IN ('auth.operation_unconfirmed', 'upload.scan_unavailable')
        AND created_at >= v_end - interval '10 minutes' AND created_at <= v_end
      ORDER BY created_at DESC, id DESC LIMIT 1;
    END IF;

    IF v_event_id IS NULL THEN
      CONTINUE;
    END IF;

    INSERT INTO hh_access.security_alerts(event_id, status, revision)
    VALUES (v_event_id, 'open', 1)
    ON CONFLICT (event_id) DO NOTHING;

    IF FOUND THEN
      v_inserted := v_inserted + 1;
      INSERT INTO hh_access.security_alert_history(event_id, revision, status, reason, actor_id)
      VALUES (v_event_id, 1, 'open', 'review', auth.uid());
      INSERT INTO hh_access.security_events(event_type, outcome, actor_id, actor_role, target_type, target_id)
      VALUES ('alert.flagged', 'SUCCESS', auth.uid(), 'admin', 'event', v_event_id);
      v_flagged := v_flagged || jsonb_build_object('signal', v_sig->>'id', 'event_id', v_event_id, 'status', 'created');
    ELSE
      v_already := v_already + 1;
      v_flagged := v_flagged || jsonb_build_object('signal', v_sig->>'id', 'event_id', v_event_id, 'status', 'deduplicated');
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'window_end', v_end,
    'created_count', v_inserted,
    'deduplicated_count', v_already,
    'alerts', v_flagged
  );
END;
$$;

REVOKE ALL ON FUNCTION public.center_evaluate_and_flag_thresholds(timestamptz, jsonb) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.center_evaluate_and_flag_thresholds(timestamptz, jsonb) TO authenticated;
