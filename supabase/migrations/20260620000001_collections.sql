-- ─────────────────────────────────────────────
-- Collections system for So Fetch
-- ─────────────────────────────────────────────

CREATE TABLE public.collections (
  id            uuid        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name          text        NOT NULL,
  slug          text        NOT NULL UNIQUE,
  description   text,
  banner_image  text,
  type          text        NOT NULL DEFAULT 'manual'  CHECK (type IN ('manual','smart')),
  featured      boolean     NOT NULL DEFAULT false,
  display_order integer     NOT NULL DEFAULT 0,
  status        text        NOT NULL DEFAULT 'active'  CHECK (status IN ('active','draft','archived')),
  -- Smart collection rules (NULL for manual)
  rule_category   text,
  rule_tags       jsonb     DEFAULT '[]'::jsonb,
  rule_price_min  integer,
  rule_price_max  integer,
  rule_featured   boolean,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

-- Manual: explicit ordered product membership
CREATE TABLE public.collection_products (
  id            uuid        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  collection_id uuid        NOT NULL REFERENCES public.collections(id) ON DELETE CASCADE,
  product_id    uuid        NOT NULL REFERENCES public.products(id)    ON DELETE CASCADE,
  position      integer     NOT NULL DEFAULT 0,
  created_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (collection_id, product_id)
);

-- ── Indexes ──────────────────────────────────
CREATE INDEX collections_slug_idx     ON public.collections(slug);
CREATE INDEX collections_status_idx   ON public.collections(status);
CREATE INDEX collections_featured_idx ON public.collections(featured) WHERE featured = true;
CREATE INDEX collection_products_collection_idx ON public.collection_products(collection_id, position);

-- ── Updated-at trigger ────────────────────────
CREATE TRIGGER collections_set_updated_at
  BEFORE UPDATE ON public.collections
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ── RLS ──────────────────────────────────────
GRANT SELECT ON public.collections         TO anon, authenticated;
GRANT ALL    ON public.collections         TO service_role;
GRANT SELECT ON public.collection_products TO anon, authenticated;
GRANT ALL    ON public.collection_products TO service_role;

ALTER TABLE public.collections         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collection_products ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can view active collections"
  ON public.collections FOR SELECT USING (status = 'active');

CREATE POLICY "Public can view collection products"
  ON public.collection_products FOR SELECT USING (true);

-- ── Seed: canonical collections ───────────────
INSERT INTO public.collections (name, slug, description, type, featured, display_order, status, rule_featured)
VALUES
  ('Best Sellers',       'best-sellers',    'The ones everyone keeps coming back for.',                     'smart',  true,  1, 'active', true),
  ('New Arrivals',       'new-arrivals',    'Fresh from the studio — latest handmade additions.',           'smart',  false, 2, 'active', null),
  ('Birthday Gifts',     'birthday-gifts',  'Make their day, kept forever.',                               'smart',  false, 3, 'active', null),
  ('Anniversary Gifts',  'anniversary-gifts','For the years that matter.',                                 'smart',  false, 4, 'active', null),
  ('Just Because',       'just-because',    'No reason needed. The best kind of gift.',                    'smart',  false, 5, 'active', null),
  ('Bouquets',           'bouquets',        'Flowers that don''t wilt. Sit on her shelf forever.',          'smart',  false, 6, 'active', null),
  ('Plushies',           'plushies',        'Soft, squishy, and impossible not to love.',                  'smart',  false, 7, 'active', null),
  ('Under ₹999',         'under-999',       'Thoughtful doesn''t have to cost a lot.',                     'smart',  false, 8, 'active', null),
  ('Under ₹1499',        'under-1499',      'Great gifts at every budget.',                                'smart',  false, 9, 'active', null),
  ('Premium Gifts',      'premium-gifts',   'For the moments that deserve something extra.',               'smart',  false,10, 'active', null);

-- Set smart rules
UPDATE public.collections SET rule_tags = '["birthday"]'::jsonb     WHERE slug = 'birthday-gifts';
UPDATE public.collections SET rule_tags = '["anniversary"]'::jsonb   WHERE slug = 'anniversary-gifts';
UPDATE public.collections SET rule_tags = '["just-because"]'::jsonb  WHERE slug = 'just-because';
UPDATE public.collections SET rule_category = 'bouquets'             WHERE slug = 'bouquets';
UPDATE public.collections SET rule_category = 'plushies'             WHERE slug = 'plushies';
UPDATE public.collections SET rule_price_max = 99900                 WHERE slug = 'under-999';
UPDATE public.collections SET rule_price_max = 149900                WHERE slug = 'under-1499';
UPDATE public.collections SET rule_price_min = 200000                WHERE slug = 'premium-gifts';
