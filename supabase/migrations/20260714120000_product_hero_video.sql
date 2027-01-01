-- ─────────────────────────────────────────────────────────────
-- Let the admin panel tag one uploaded video per product as the
-- "hero video" — the clip that autoplays on the product page and
-- on category/listing cards, instead of the static hero image.
--
-- Previously the storefront just grabbed `images[0]` that looked
-- like a video file, with no way to pick *which* uploaded video
-- (if several) should be the one that autoplays, and no way to
-- surface it on listing cards at all. This column makes that an
-- explicit, admin-controlled choice.
-- ─────────────────────────────────────────────────────────────

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS hero_video_url text;

NOTIFY pgrst, 'reload schema';
