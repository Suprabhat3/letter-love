BEGIN;

CREATE TABLE IF NOT EXISTS public.garden_flowers (
  card_id TEXT NOT NULL REFERENCES public.cards(id) ON DELETE CASCADE,
  viewer_hash TEXT NOT NULL,
  slot INTEGER NOT NULL CHECK (slot >= 0),
  seed SMALLINT NOT NULL CHECK (seed BETWEEN 0 AND 5),
  name TEXT NOT NULL DEFAULT '' CHECK (char_length(name) <= 24),
  PRIMARY KEY (card_id, viewer_hash),
  UNIQUE (card_id, slot)
);

ALTER TABLE public.garden_flowers ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.garden_flowers FROM anon, authenticated;
GRANT SELECT, INSERT ON public.garden_flowers TO service_role;

-- A single snapshot for the flower count, the viewer's location and this bed.
-- Only a full bed opens the next one. A returning visitor lands on their own.
CREATE OR REPLACE FUNCTION public.garden_bed(p_card_id text, p_viewer_hash text, p_bed integer)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  WITH stats AS (
    SELECT count(*)::integer AS total,
           (SELECT slot FROM garden_flowers WHERE card_id = p_card_id AND viewer_hash = p_viewer_hash) AS mine
    FROM garden_flowers WHERE card_id = p_card_id
  ), selected AS (
    SELECT *, greatest(0, least(coalesce(p_bed, mine / 20, total / 20), total / 20)) AS bed
    FROM stats
  )
  SELECT jsonb_build_object(
    'count', total, 'mine', mine, 'bed', bed,
    'flowers', coalesce((
      SELECT jsonb_agg(jsonb_build_object('slot', slot, 'seed', seed, 'name', name) ORDER BY slot)
      FROM garden_flowers WHERE card_id = p_card_id AND slot BETWEEN bed * 20 AND bed * 20 + 19
    ), '[]'::jsonb)
  ) FROM selected;
$$;

REVOKE ALL ON FUNCTION public.garden_bed(text, text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.garden_bed(text, text, integer) TO service_role;

COMMIT;
