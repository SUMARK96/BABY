-- =============================================================================
-- سرّنا الصغير (A Little Secret) - Simplified Voting & WhatsApp Reveal Schema
-- Migration: 20261222000000_initial_schema.sql
--
-- Security Design Principles:
-- 1. Zero pre-reveal leak: `public.event_secrets` holds the actual gender with
--    NO public/anon access. Only authenticated admins (`public.is_admin()`) can
--    read or write it.
-- 2. Database-enforced invariant: `public.event_state.revealed_gender` MUST be
--    NULL whenever `status <> 'revealed'`.
-- 3. Privacy of WhatsApp numbers: `public.votes` stores voter names and phone
--    numbers with admin-only SELECT RLS. Public visitors NEVER see phone
--    numbers or individual vote records.
-- 4. Duplicate prevention: `whatsapp_normalized` is UNIQUE so each phone number
--    can vote only once.
-- 5. Zero-PII Realtime: Only `public.event_state` and aggregated
--    `public.live_stats` are published to `supabase_realtime`.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. Timestamp trigger helper
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- -----------------------------------------------------------------------------
-- 2. Admin allowlist (`public.admins`) & authorization helper
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admins (
  user_id      UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email        TEXT NOT NULL UNIQUE,
  display_name TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.admins ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.admins FROM PUBLIC, anon;
GRANT SELECT ON TABLE public.admins TO authenticated;

CREATE POLICY "Admins can view their own admin record"
  ON public.admins
  FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admins
    WHERE user_id = (SELECT auth.uid())
  );
$$;

REVOKE EXECUTE ON FUNCTION public.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

-- -----------------------------------------------------------------------------
-- 3. Private Secret Storage (`public.event_secrets`) - NEVER PUBLIC
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.event_secrets (
  id            BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (id = TRUE),
  actual_gender TEXT CHECK (actual_gender IS NULL OR actual_gender IN ('boy', 'girl')),
  baby_name_ar  TEXT CHECK (baby_name_ar IS NULL OR char_length(btrim(baby_name_ar)) <= 80),
  updated_by    UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.event_secrets ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.event_secrets FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE ON TABLE public.event_secrets TO authenticated;

CREATE POLICY "Only admins can read event secrets"
  ON public.event_secrets
  FOR SELECT
  TO authenticated
  USING (public.is_admin());

CREATE POLICY "Only admins can insert event secrets"
  ON public.event_secrets
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "Only admins can update event secrets"
  ON public.event_secrets
  FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

INSERT INTO public.event_secrets (id, actual_gender)
VALUES (TRUE, NULL)
ON CONFLICT (id) DO NOTHING;

CREATE TRIGGER trg_event_secrets_updated_at
  BEFORE UPDATE ON public.event_secrets
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 4. Public Event State (`public.event_state`) - Safe for Realtime & Clients
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.event_state (
  id                    BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (id = TRUE),
  title_ar              TEXT NOT NULL DEFAULT 'سرّنا الصغير',
  scheduled_reveal_at   TIMESTAMPTZ NOT NULL DEFAULT '2026-12-25T21:00:00+04:00',
  timezone              TEXT NOT NULL DEFAULT 'Asia/Dubai',
  status                TEXT NOT NULL DEFAULT 'waiting'
                        CHECK (status IN ('waiting', 'revealed')),
  is_voting_open        BOOLEAN NOT NULL DEFAULT TRUE,
  revealed_at           TIMESTAMPTZ,
  revealed_gender       TEXT CHECK (revealed_gender IS NULL OR revealed_gender IN ('boy', 'girl')),
  revealed_name_ar      TEXT,
  whatsapp_last_sent_at TIMESTAMPTZ,
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT chk_revealed_fields_only_when_revealed CHECK (
    (
      status = 'revealed'
      AND revealed_gender IS NOT NULL
      AND revealed_at IS NOT NULL
    )
    OR (
      status <> 'revealed'
      AND revealed_gender IS NULL
      AND revealed_at IS NULL
      AND revealed_name_ar IS NULL
    )
  )
);

ALTER TABLE public.event_state ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.event_state FROM PUBLIC;
GRANT SELECT ON TABLE public.event_state TO anon, authenticated;
GRANT UPDATE ON TABLE public.event_state TO authenticated;

CREATE POLICY "Public can read non-secret event state"
  ON public.event_state
  FOR SELECT
  TO anon, authenticated
  USING (TRUE);

CREATE POLICY "Only admins can update event state"
  ON public.event_state
  FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

INSERT INTO public.event_state (id)
VALUES (TRUE)
ON CONFLICT (id) DO NOTHING;

CREATE TRIGGER trg_event_state_updated_at
  BEFORE UPDATE ON public.event_state
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 5. Family Votes (`public.votes`) - Private PII (name + WhatsApp number)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.votes (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  voter_name          TEXT NOT NULL CHECK (char_length(btrim(voter_name)) BETWEEN 2 AND 50),
  whatsapp_raw        TEXT NOT NULL CHECK (char_length(btrim(whatsapp_raw)) BETWEEN 7 AND 25),
  whatsapp_normalized TEXT NOT NULL UNIQUE CHECK (whatsapp_normalized ~ '^[0-9]{8,15}$'),
  prediction          TEXT NOT NULL CHECK (prediction IN ('boy', 'girl')),
  whatsapp_status     TEXT NOT NULL DEFAULT 'pending'
                      CHECK (whatsapp_status IN ('pending', 'sent', 'failed')),
  whatsapp_message_id TEXT,
  whatsapp_error      TEXT,
  whatsapp_sent_at    TIMESTAMPTZ,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_votes_prediction ON public.votes (prediction);
CREATE INDEX IF NOT EXISTS idx_votes_whatsapp_status ON public.votes (whatsapp_status);
CREATE INDEX IF NOT EXISTS idx_votes_created_at ON public.votes (created_at DESC);

ALTER TABLE public.votes ENABLE ROW LEVEL SECURITY;

-- Public/anon cannot read ANY phone numbers or individual votes.
REVOKE ALL ON TABLE public.votes FROM PUBLIC, anon;
GRANT SELECT, UPDATE, DELETE ON TABLE public.votes TO authenticated;

CREATE POLICY "Only admins can read votes"
  ON public.votes
  FOR SELECT
  TO authenticated
  USING (public.is_admin());

CREATE POLICY "Only admins can update vote delivery status"
  ON public.votes
  FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Only admins can delete votes"
  ON public.votes
  FOR DELETE
  TO authenticated
  USING (public.is_admin());

CREATE TRIGGER trg_votes_updated_at
  BEFORE UPDATE ON public.votes
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 6. Live Aggregated Stats (`public.live_stats`) - Zero-PII Realtime table
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.live_stats (
  id          BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (id = TRUE),
  total_votes INTEGER NOT NULL DEFAULT 0 CHECK (total_votes >= 0),
  boy_votes   INTEGER NOT NULL DEFAULT 0 CHECK (boy_votes >= 0),
  girl_votes  INTEGER NOT NULL DEFAULT 0 CHECK (girl_votes >= 0),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.live_stats ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.live_stats FROM PUBLIC;
GRANT SELECT ON TABLE public.live_stats TO anon, authenticated;

CREATE POLICY "Public can read aggregated live stats"
  ON public.live_stats
  FOR SELECT
  TO anon, authenticated
  USING (TRUE);

INSERT INTO public.live_stats (id)
VALUES (TRUE)
ON CONFLICT (id) DO NOTHING;

CREATE OR REPLACE FUNCTION public.refresh_live_stats()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_boy  INTEGER;
  v_girl INTEGER;
BEGIN
  SELECT
    COUNT(*) FILTER (WHERE prediction = 'boy')::INTEGER,
    COUNT(*) FILTER (WHERE prediction = 'girl')::INTEGER
  INTO v_boy, v_girl
  FROM public.votes;

  UPDATE public.live_stats
  SET
    boy_votes   = COALESCE(v_boy, 0),
    girl_votes  = COALESCE(v_girl, 0),
    total_votes = COALESCE(v_boy, 0) + COALESCE(v_girl, 0),
    updated_at  = now()
  WHERE id = TRUE;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.refresh_live_stats() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.trg_sync_live_stats()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM public.refresh_live_stats();
  RETURN NULL;
END;
$$;

CREATE TRIGGER trg_votes_sync_stats
  AFTER INSERT OR UPDATE OF prediction OR DELETE ON public.votes
  FOR EACH STATEMENT
  EXECUTE FUNCTION public.trg_sync_live_stats();

-- -----------------------------------------------------------------------------
-- 7. Admin Audit Logs (`public.event_audit_logs`)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.event_audit_logs (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id   UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  action     TEXT NOT NULL,
  metadata   JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at
  ON public.event_audit_logs (created_at DESC);

ALTER TABLE public.event_audit_logs ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.event_audit_logs FROM PUBLIC, anon;
GRANT SELECT ON TABLE public.event_audit_logs TO authenticated;

CREATE POLICY "Only admins can read audit logs"
  ON public.event_audit_logs
  FOR SELECT
  TO authenticated
  USING (public.is_admin());

-- -----------------------------------------------------------------------------
-- 8. Core RPC Functions
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_server_time()
RETURNS TIMESTAMPTZ
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT now();
$$;

GRANT EXECUTE ON FUNCTION public.get_server_time() TO anon, authenticated;

-- Public family vote submission (duplicate phone blocked, returns aggregate stats)
CREATE OR REPLACE FUNCTION public.submit_family_vote(
  p_voter_name          TEXT,
  p_whatsapp_raw        TEXT,
  p_whatsapp_normalized TEXT,
  p_prediction          TEXT
)
RETURNS TABLE (
  vote_id     UUID,
  voter_name  TEXT,
  prediction  TEXT,
  total_votes INTEGER,
  boy_votes   INTEGER,
  girl_votes  INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_clean_name  TEXT;
  v_clean_raw   TEXT;
  v_clean_norm  TEXT;
  v_status      TEXT;
  v_voting_open BOOLEAN;
  v_vote_id     UUID;
  v_stats       public.live_stats%ROWTYPE;
BEGIN
  v_clean_name := btrim(p_voter_name);
  v_clean_raw  := btrim(p_whatsapp_raw);
  v_clean_norm := regexp_replace(btrim(p_whatsapp_normalized), '[^0-9]', '', 'g');

  IF v_clean_name IS NULL OR char_length(v_clean_name) < 2 OR char_length(v_clean_name) > 50 THEN
    RAISE EXCEPTION 'INVALID_NAME';
  END IF;

  IF v_clean_norm IS NULL OR v_clean_norm !~ '^[0-9]{8,15}$' THEN
    RAISE EXCEPTION 'INVALID_PHONE';
  END IF;

  IF p_prediction NOT IN ('boy', 'girl') THEN
    RAISE EXCEPTION 'INVALID_PREDICTION';
  END IF;

  SELECT status, is_voting_open
  INTO v_status, v_voting_open
  FROM public.event_state
  WHERE id = TRUE;

  IF v_status <> 'waiting' OR COALESCE(v_voting_open, FALSE) = FALSE THEN
    RAISE EXCEPTION 'VOTING_CLOSED';
  END IF;

  IF EXISTS (SELECT 1 FROM public.votes WHERE whatsapp_normalized = v_clean_norm) THEN
    RAISE EXCEPTION 'DUPLICATE_PHONE';
  END IF;

  INSERT INTO public.votes (voter_name, whatsapp_raw, whatsapp_normalized, prediction)
  VALUES (v_clean_name, v_clean_raw, v_clean_norm, p_prediction)
  RETURNING id INTO v_vote_id;

  SELECT * INTO v_stats FROM public.live_stats WHERE id = TRUE;

  RETURN QUERY SELECT
    v_vote_id,
    v_clean_name,
    p_prediction,
    COALESCE(v_stats.total_votes, 0),
    COALESCE(v_stats.boy_votes, 0),
    COALESCE(v_stats.girl_votes, 0);
END;
$$;

GRANT EXECUTE ON FUNCTION public.submit_family_vote(TEXT, TEXT, TEXT, TEXT) TO anon, authenticated;

-- Admin-only manual reveal activation (copies secret gender to public state atomically)
CREATE OR REPLACE FUNCTION public.reveal_event()
RETURNS public.event_state
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_secret public.event_secrets%ROWTYPE;
  v_state  public.event_state%ROWTYPE;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;

  SELECT * INTO v_secret FROM public.event_secrets WHERE id = TRUE;

  IF v_secret.actual_gender IS NULL THEN
    RAISE EXCEPTION 'SECRET_NOT_CONFIGURED';
  END IF;

  UPDATE public.event_state
  SET
    status           = 'revealed',
    is_voting_open   = FALSE,
    revealed_at      = COALESCE(revealed_at, now()),
    revealed_gender  = v_secret.actual_gender,
    revealed_name_ar = NULLIF(btrim(COALESCE(v_secret.baby_name_ar, '')), '')
  WHERE id = TRUE
  RETURNING * INTO v_state;

  INSERT INTO public.event_audit_logs (actor_id, action, metadata)
  VALUES (
    (SELECT auth.uid()),
    'event_revealed',
    jsonb_build_object('revealed_at', v_state.revealed_at)
  );

  RETURN v_state;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.reveal_event() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reveal_event() TO authenticated;

-- Admin-only reset (useful for safe testing before the event date)
CREATE OR REPLACE FUNCTION public.reset_event_to_waiting()
RETURNS public.event_state
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_state public.event_state%ROWTYPE;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;

  UPDATE public.event_state
  SET
    status           = 'waiting',
    is_voting_open   = TRUE,
    revealed_at      = NULL,
    revealed_gender  = NULL,
    revealed_name_ar = NULL
  WHERE id = TRUE
  RETURNING * INTO v_state;

  INSERT INTO public.event_audit_logs (actor_id, action, metadata)
  VALUES ((SELECT auth.uid()), 'event_reset', '{}'::JSONB);

  RETURN v_state;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.reset_event_to_waiting() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reset_event_to_waiting() TO authenticated;

-- -----------------------------------------------------------------------------
-- 9. Supabase Realtime Publication (Safe public tables ONLY)
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'event_state'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.event_state;
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'live_stats'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.live_stats;
    END IF;
  END IF;
END;
$$;
