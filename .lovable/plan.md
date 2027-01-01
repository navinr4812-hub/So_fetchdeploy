## Sync uploaded `cherish-ship-ritesh_2.zip` into project

### Scope
- Full overwrite of `src/` from the zip.
- Add any migrations from the zip that don't already exist in `supabase/migrations/`.
- Keep current Lovable Cloud backend (do not touch `.env`, `src/integrations/supabase/{client,client.server,auth-middleware,auth-attacher,types}.ts`).
- Keep Cloudflare deploy setup (`vite.config.ts`, `wrangler.jsonc`, `scripts/mirror-dist.mjs`, `package.json`, `bunfig.toml`).

### Steps
1. Extract zip to `/tmp/upload/` and strip `.git` if present.
2. Snapshot the 5 auto-gen Supabase files listed above to `/tmp/keep/`.
3. `rm -rf src/` then copy `cherish-ship-ritesh/src/` from the zip into `src/`.
4. Restore the 5 auto-gen Supabase files from `/tmp/keep/` (overwriting whatever the zip shipped).
5. Diff `cherish-ship-ritesh/supabase/migrations/` against `supabase/migrations/`; copy over any new migration files only. Existing timestamps stay as-is. Do NOT run migrations against the current backend automatically — flag any new ones so you can decide.
6. Run `bun install` in case the zip's `src/` imports new deps already present in the zip's `package.json` (we skim for missing imports; if any, install with `bun add`).
7. Verify build: rely on the auto build/typecheck; fix only breakages caused by the sync (typically missing deps or references to the retained Supabase types).

### Not doing
- Not overwriting `package.json`, `vite.config.ts`, `wrangler.jsonc`, `scripts/`, `.env`, or `src/integrations/supabase/*` — that's what preserves the Cloudflare + current-backend setup.
- Not running new migrations automatically; I'll list them after sync and you decide.
