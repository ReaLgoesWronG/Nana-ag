-- ============================================================================
-- Nana AG — 0007: Service-Role-Only RPCs for private.user_recovery
-- Keeps private.user_recovery unexposed to PostgREST while letting
-- the account-recovery Edge Function read/write via service_role.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.service_upsert_recovery(
  p_user_id uuid,
  p_salt text,
  p_hash text,
  p_lookup text
)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  INSERT INTO private.user_recovery (
    user_id, code_salt, code_hash, code_lookup, failed_attempts, locked_until
  ) VALUES (
    p_user_id, p_salt, p_hash, p_lookup, 0, NULL
  )
  ON CONFLICT (user_id) DO UPDATE SET
    code_salt = EXCLUDED.code_salt,
    code_hash = EXCLUDED.code_hash,
    code_lookup = EXCLUDED.code_lookup,
    failed_attempts = 0,
    locked_until = NULL,
    updated_at = now();
$$;

CREATE OR REPLACE FUNCTION public.service_get_recovery_by_lookup(p_lookup text)
RETURNS TABLE (
  user_id uuid,
  code_salt text,
  code_hash text,
  failed_attempts integer,
  locked_until timestamptz
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT r.user_id, r.code_salt, r.code_hash, r.failed_attempts, r.locked_until
  FROM private.user_recovery r
  WHERE r.code_lookup = p_lookup
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.service_record_recovery_failure(p_user_id uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  UPDATE private.user_recovery
  SET
    failed_attempts = failed_attempts + 1,
    locked_until = CASE
      WHEN failed_attempts + 1 >= 5 THEN now() + interval '15 minutes'
      ELSE locked_until
    END,
    updated_at = now()
  WHERE user_id = p_user_id;
$$;

-- Lock all three strictly to service_role (zero anon/authenticated access)
REVOKE ALL ON FUNCTION public.service_upsert_recovery(uuid, text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.service_get_recovery_by_lookup(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.service_record_recovery_failure(uuid) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.service_upsert_recovery(uuid, text, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.service_get_recovery_by_lookup(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.service_record_recovery_failure(uuid) TO service_role;
