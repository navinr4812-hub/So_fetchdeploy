# Grand Gesture tagging + filter pills — what was actually wrong

## 1. Products on the Grand Gestures occasion page weren't tagged / no golden shine
The code that decides "is this a grand gesture product" (in `ProductCard.tsx`
and `CollectionPage.tsx`) checks **two** signals — the `grand_gesture` boolean
column and whether `occasions` contains `"grand-gestures"` — and the admin
panel now keeps both in sync whenever you toggle either one.

The problem: that two-way sync only runs when a product is *saved through the
admin panel*. Any product that was tagged before this sync existed can still
have only one of the two set in the database (e.g. `occasions` includes
`"grand-gestures"` but `grand_gesture` is still `false`). That drift is why:
- the golden shine / "✧ grand gesture" badge didn't show on the listing tile
  even though the product is clearly a grand-gesture item, and
- clicking the "grand gesture" filter pill made items vanish — they were on
  the page via `occasions`, but the pill (in the old data) landed on a
  product where that flag genuinely disagreed with the other.

**Fix included in this zip:** a new migration,
`supabase/migrations/20260714000000_sync_grand_gesture_occasions.sql`, backfills
every existing row so `grand_gesture` and `occasions` agree. It's idempotent —
safe to run any time.

**You still need to run it** against your live Supabase project (I don't have
DB access from here). Same process as before:
1. Supabase dashboard → SQL Editor.
2. Paste in the contents of
   `supabase/migrations/20260714000000_sync_grand_gesture_occasions.sql` and
   run it.
3. It ends with `NOTIFY pgrst, 'reload schema'`, so no restart needed.

If you're not 100% sure the two earlier migrations
(`20260712000000_product_occasions.sql` and
`20260713000000_product_important_tags.sql`) were ever run on the *live*
database, run those first — this new one depends on both columns existing.

## 2. Filter pills removed from pages where they didn't make sense
- `/occasion/grand-gestures` (and every other `/occasion/:slug` page) no
  longer shows the "best sellers / featured / grand gesture" pill row — you're
  already looking at one occasion, and having a same-named filter on top of it
  was confusing (and is exactly what surfaced the data-drift bug above).
- `/best-sellers` no longer shows those three pills either, for the same
  reason.

This was done by adding a `showTagFilters` prop to `CollectionPage`
(default `true`, so `/shop`, `/featured`, `/bouquets`, etc. are unaffected) and
setting it to `false` in `src/routes/occasion.$slug.tsx` and
`src/routes/best-sellers.tsx`.

## 3. Getting this live
This zip only changes the code and adds the migration file — it doesn't push
anything to your connected Supabase project or your Lovable/GitHub repo. To
actually see these changes on sofetch.in you'll need to:
1. Run the SQL migration above in Supabase.
2. Get this code onto the branch that's connected to Lovable (e.g. push it to
   your GitHub repo, or paste the changed files into the Lovable editor) so it
   syncs and redeploys.
