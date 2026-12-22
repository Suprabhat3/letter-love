-- Photos on cards. The files live in ImageKit; this table holds their URLs and
-- which card they belong to.
--
-- Run this BEFORE switching on any template with `photoSlots`. Nothing that is
-- live today reads this table, so it is safe to run ahead of the code.
--
-- Photos are their own rows rather than URLs inside `cards.data` because `data`
-- is whatever the sender's browser posted. A URL in there could point anywhere;
-- a URL in here was written by our server after it uploaded the file.

BEGIN;

CREATE TABLE IF NOT EXISTS public.card_photos (
  -- Unguessable, and known only to the browser that uploaded the photo: holding
  -- the id is what allows attaching it, so signed-out senders can add photos.
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  -- NULL until the card is saved. SET NULL, not CASCADE: the row has to outlive
  -- the card, because `file_id` is the only way to delete the file itself.
  card_id     TEXT REFERENCES public.cards(id) ON DELETE SET NULL,
  slot        SMALLINT CHECK (slot BETWEEN 0 AND 9),
  file_id     TEXT NOT NULL UNIQUE,
  url         TEXT NOT NULL CHECK (url LIKE 'https://%'),
  width       INTEGER NOT NULL CHECK (width > 0),
  height      INTEGER NOT NULL CHECK (height > 0),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  -- Set once and kept. No card but an `attached_at` means the card or the photo
  -- was deleted, so the file can go at once instead of waiting out the grace
  -- period a half-written draft gets.
  attached_at TIMESTAMPTZ,
  UNIQUE (card_id, slot)
);

-- What the cleanup in lib/photos-server.ts looks for.
CREATE INDEX IF NOT EXISTS idx_card_photos_loose
  ON public.card_photos(created_at) WHERE card_id IS NULL;

ALTER TABLE public.card_photos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.card_photos FROM anon, authenticated;
GRANT SELECT (id, card_id, slot, url, width, height) ON public.card_photos TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.card_photos TO service_role;

-- The editor reloads the photos of a card you own. Visitors get theirs from the
-- server, like the rest of the card.
DROP POLICY IF EXISTS "card_photos_select_own" ON public.card_photos;
CREATE POLICY "card_photos_select_own"
  ON public.card_photos FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.cards c WHERE c.id = card_id AND c.user_id = auth.uid()
  ));

-- Make `p_photo_ids` exactly the photos on a card. The position in the array is
-- the slot, and NULL leaves that slot empty. Returns FALSE and changes nothing
-- if any photo is missing, repeated, or already on a different card.
CREATE OR REPLACE FUNCTION public.set_card_photos(p_card_id TEXT, p_photo_ids UUID[])
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  wanted INTEGER;
  usable INTEGER;
BEGIN
  SELECT count(*) INTO wanted FROM unnest(p_photo_ids) AS u(id) WHERE u.id IS NOT NULL;

  -- Locked, so two cards saved at once cannot both take the same photo.
  PERFORM 1 FROM card_photos WHERE id = ANY(p_photo_ids) ORDER BY id FOR UPDATE;
  SELECT count(*) INTO usable FROM card_photos
   WHERE id = ANY(p_photo_ids) AND (card_id IS NULL OR card_id = p_card_id);
  IF usable <> wanted THEN
    RETURN FALSE;
  END IF;

  -- Clear first: reordering in place would trip UNIQUE (card_id, slot).
  UPDATE card_photos SET card_id = NULL, slot = NULL WHERE card_id = p_card_id;
  UPDATE card_photos p
     SET card_id = p_card_id,
         slot = u.position - 1,
         attached_at = COALESCE(p.attached_at, NOW())
    FROM unnest(p_photo_ids) WITH ORDINALITY AS u(id, position)
   WHERE p.id = u.id;
  RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION public.set_card_photos(TEXT, UUID[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_card_photos(TEXT, UUID[]) TO service_role;

COMMIT;
