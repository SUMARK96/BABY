-- Hardening migration: revoke direct EXECUTE on trigger helper and make
-- get_server_time() SECURITY INVOKER since it only reads Postgres now().
REVOKE EXECUTE ON FUNCTION public.trg_sync_live_stats() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_server_time()
RETURNS TIMESTAMPTZ
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT now();
$$;
GRANT EXECUTE ON FUNCTION public.get_server_time() TO anon, authenticated;
