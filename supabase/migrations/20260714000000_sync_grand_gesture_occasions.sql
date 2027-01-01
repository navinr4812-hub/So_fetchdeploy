-- ─────────────────────────────────────────────────────────────
-- Backfill: keep `grand_gesture` (boolean) and `occasions` (jsonb
-- array containing "grand-gestures") in sync on EXISTING rows.
--
-- The admin panel now keeps these two signals in sync going forward
-- (toggling one flips the other), but any product saved *before* that
-- sync existed can still have only one of the two set. That drift is
-- exactly what causes:
--   - a product to show up on /occasion/grand-gestures (occasions
--     array has it) but not show the golden "grand gesture" card
--     shine / badge (grand_gesture column is false), and
--   - the "grand gesture" filter pill to hide products that are
--     visibly on a grand-gesture listing.
--
-- This migration is idempotent and safe to re-run.
-- ─────────────────────────────────────────────────────────────

-- If a product is flagged grand_gesture = true, make sure "grand-gestures"
-- is present in its occasions array.
UPDATE public.products
SET occasions = occasions || '["grand-gestures"]'::jsonb
WHERE grand_gesture = true
  AND NOT (occasions @> '["grand-gestures"]'::jsonb);

-- If a product's occasions array already contains "grand-gestures", make
-- sure the grand_gesture boolean flag matches.
UPDATE public.products
SET grand_gesture = true
WHERE occasions @> '["grand-gestures"]'::jsonb
  AND grand_gesture = false;

NOTIFY pgrst, 'reload schema';
