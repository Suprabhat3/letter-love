-- "Tell me when it's opened": web push notifications for the sender of a card.
--
-- Safe to run before or after the code, and safe to run twice. Until it has
-- been run (and the VAPID keys are set) the button simply doesn't appear.
-- Needs migration 0003, for `card_views`.

BEGIN;

-- One row per (card, browser). Rows hang off the card, not an account, so a
-- guest can have them and they are still there after the guest signs in and
-- claims the card.
CREATE TABLE IF NOT EXISTS public.card_push_subscriptions (
  card_id     TEXT NOT NULL REFERENCES public.cards(id) ON DELETE CASCADE,
  -- Our server POSTs to this address. lib/push-message.ts only lets through the
  -- known push services; these checks are the last line, not the defence.
  endpoint    TEXT NOT NULL CHECK (endpoint LIKE 'https://%' AND char_length(endpoint) <= 1024),
  p256dh      TEXT NOT NULL CHECK (char_length(p256dh) = 87),
  auth        TEXT NOT NULL CHECK (char_length(auth) = 22),
  -- The sender's own viewer hash for this card (lib/viewer.ts), so that looking
  -- at their own letter doesn't notify them.
  viewer_hash TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (card_id, endpoint)
);

-- A browser that is gone is gone for every card it was listening to.
CREATE INDEX IF NOT EXISTS idx_card_push_endpoint
  ON public.card_push_subscriptions(endpoint);

-- What the sender has already been told. The primary key is what makes "at most
-- once" true: of two opens at the same moment, only one can insert the row.
CREATE TABLE IF NOT EXISTS public.card_push_sent (
  card_id TEXT NOT NULL REFERENCES public.cards(id) ON DELETE CASCADE,
  -- 'open', 'reaction', 'flower', or 'reply:' and the reply's card id.
  event   TEXT NOT NULL CHECK (char_length(event) <= 80),
  sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (card_id, event)
);

ALTER TABLE public.card_push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.card_push_sent ENABLE ROW LEVEL SECURITY;
-- No policies on either: only the service role touches them.
REVOKE ALL ON public.card_push_subscriptions, public.card_push_sent FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.card_push_subscriptions TO service_role;
GRANT SELECT, INSERT ON public.card_push_sent TO service_role;

-- Listen to a card. Returns FALSE, and stores nothing, unless the caller is its
-- sender: the owner, or a guest holding the claim token of an unowned card.
-- NULL never equals NULL here, so a missing user or token matches nothing.
CREATE OR REPLACE FUNCTION public.add_card_push(
  p_card_id     TEXT,
  p_user_id     UUID,
  p_claim_token TEXT,
  p_endpoint    TEXT,
  p_p256dh      TEXT,
  p_auth        TEXT,
  p_viewer_hash TEXT
) RETURNS BOOLEAN
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
BEGIN
  -- Locked, so a claim or another browser cannot slip in before the cap below.
  PERFORM 1 FROM cards c
   WHERE c.id = p_card_id
     AND (c.user_id = p_user_id OR (c.user_id IS NULL AND c.claim_token = p_claim_token))
   FOR NO KEY UPDATE;
  IF NOT FOUND THEN
    RETURN FALSE;
  END IF;

  INSERT INTO card_push_subscriptions (card_id, endpoint, p256dh, auth, viewer_hash, created_at)
  VALUES (p_card_id, p_endpoint, p_p256dh, p_auth, p_viewer_hash, clock_timestamp())
  ON CONFLICT (card_id, endpoint) DO UPDATE
    SET p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth,
        viewer_hash = EXCLUDED.viewer_hash, created_at = EXCLUDED.created_at;

  -- Five browsers per card. The oldest makes room, so the one in the sender's
  -- hand always works.
  DELETE FROM card_push_subscriptions s
   WHERE s.card_id = p_card_id
     AND s.endpoint NOT IN (
       SELECT n.endpoint FROM card_push_subscriptions n
        WHERE n.card_id = p_card_id ORDER BY n.created_at DESC LIMIT 5
     );
  RETURN TRUE;
END;
$$;

-- Claim the right to announce one event, and return who to tell. No rows means
-- there is nothing to send: nobody is listening, the sender did it themselves,
-- or it has been announced already.
--
-- The event is only used up when somebody is listening, so an open before the
-- sender tapped the button doesn't cost them the notification.
CREATE OR REPLACE FUNCTION public.claim_card_push(
  p_card_id     TEXT,
  p_event       TEXT,
  p_viewer_hash TEXT
) RETURNS TABLE (endpoint TEXT, p256dh TEXT, auth TEXT)
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM card_push_subscriptions s WHERE s.card_id = p_card_id) THEN
    RETURN;
  END IF;

  -- The sender, from a browser that is listening, or signed in on another one:
  -- the view beacon knows the owner, reactions and flowers do not.
  IF EXISTS (
       SELECT 1 FROM card_push_subscriptions s
        WHERE s.card_id = p_card_id AND s.viewer_hash = p_viewer_hash
     ) OR EXISTS (
       SELECT 1 FROM card_views v
        WHERE v.card_id = p_card_id AND v.viewer_hash = p_viewer_hash AND v.is_owner
     ) THEN
    RETURN;
  END IF;

  INSERT INTO card_push_sent (card_id, event) VALUES (p_card_id, p_event)
  ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN
    RETURN;
  END IF;

  RETURN QUERY
    SELECT s.endpoint, s.p256dh, s.auth
      FROM card_push_subscriptions s WHERE s.card_id = p_card_id;
END;
$$;

REVOKE ALL ON FUNCTION public.add_card_push(TEXT, UUID, TEXT, TEXT, TEXT, TEXT, TEXT)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.claim_card_push(TEXT, TEXT, TEXT)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.add_card_push(TEXT, UUID, TEXT, TEXT, TEXT, TEXT, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.claim_card_push(TEXT, TEXT, TEXT) TO service_role;

COMMIT;
