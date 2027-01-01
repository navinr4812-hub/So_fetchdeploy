-- ─────────────────────────────────────────────────────────────
-- Give products a dedicated `occasions` field.
--
-- Previously, "occasions" (birthday, anniversary, etc.) were just
-- guessed out of the generic freeform `tags` array — the same array
-- used for smart-collection rule matching and ad-hoc internal tags.
-- That conflation is why occasion pages and smart collections could
-- silently break from typos or unrelated tags. This column makes
-- occasions their own clean, explicit concept.
-- ─────────────────────────────────────────────────────────────

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS occasions jsonb NOT NULL DEFAULT '[]'::jsonb;

CREATE INDEX IF NOT EXISTS products_occasions_idx ON public.products USING gin (occasions);

-- Backfill: copy any existing tag that matches a known occasion slug into
-- the new column, non-destructively (tags are left untouched, so nothing
-- existing breaks — clean up old occasion-ish tags manually if you want).
UPDATE public.products
SET occasions = (
  SELECT COALESCE(jsonb_agg(t), '[]'::jsonb)
  FROM jsonb_array_elements_text(tags) AS t
  WHERE t IN ('birthday', 'anniversary', 'just-because', 'sorry', 'thank-you', 'grand-gestures')
)
WHERE occasions = '[]'::jsonb;

NOTIFY pgrst, 'reload schema';
