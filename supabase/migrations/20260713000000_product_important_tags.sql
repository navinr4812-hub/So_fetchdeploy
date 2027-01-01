-- ─────────────────────────────────────────────────────────────
-- Give products two dedicated boolean flags: best_seller and
-- grand_gesture, so the admin panel can set "Featured", "Best Seller",
-- and "Grand Gesture" independently of each other. (Featured already
-- has its own `featured` column.)
-- ─────────────────────────────────────────────────────────────

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS best_seller boolean NOT NULL DEFAULT false;

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS grand_gesture boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS products_best_seller_idx ON public.products (best_seller);
CREATE INDEX IF NOT EXISTS products_grand_gesture_idx ON public.products (grand_gesture);

NOTIFY pgrst, 'reload schema';
