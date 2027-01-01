# Fixing: "Could not find the 'occasions' column of 'products' in the schema cache"

## What was wrong
The migration `supabase/migrations/20260712000000_product_occasions.sql`
(which adds an `occasions` column to `products`) exists in the repo but was
never applied to the live Supabase database. The frontend code and this repo's
type definitions already expect the column to exist, so admin edits that try
to save an occasion fail with a PostgREST "column not found" error.

## What I fixed in this zip
- `src/integrations/supabase/types.ts` was stale (auto-generated from the live
  DB schema) and was missing `occasions` on the `products` table types. I
  added it to the `Row`, `Insert`, and `Update` shapes so the app's TypeScript
  matches what the column will look like once it exists in the database.

## What YOU still need to do (I can't do this part — no DB access from here)
Run the migration against your actual Supabase project. Easiest way:

1. Go to your Supabase project dashboard → **SQL Editor**.
2. Paste in the full contents of
   `supabase/migrations/20260712000000_product_occasions.sql`
   (reproduced below for convenience) and click **Run**.

```sql
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS occasions jsonb NOT NULL DEFAULT '[]'::jsonb;

CREATE INDEX IF NOT EXISTS products_occasions_idx ON public.products USING gin (occasions);

UPDATE public.products
SET occasions = (
  SELECT COALESCE(jsonb_agg(t), '[]'::jsonb)
  FROM jsonb_array_elements_text(tags) AS t
  WHERE t IN ('birthday', 'anniversary', 'just-because', 'sorry', 'thank-you', 'grand-gestures')
)
WHERE occasions = '[]'::jsonb;

NOTIFY pgrst, 'reload schema';
```

3. That's it — the `NOTIFY pgrst, 'reload schema'` line at the end tells
   PostgREST to refresh immediately, so you shouldn't even need to wait or
   restart anything. Reload the admin products page and try assigning an
   occasion again.

### Alternative: Supabase CLI
If you have the CLI linked to this project:
```bash
supabase link --project-ref rtfoqvqppdjtlfnvwiku
supabase db push
```

### Alternative: Lovable
If this project syncs through Lovable's Supabase integration, check the
Lovable project tab for a pending migration/sync prompt — it may just need
you to click through an "apply changes" step.
