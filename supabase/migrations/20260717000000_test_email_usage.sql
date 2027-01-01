-- Backs the one-time-use guard for the temporary order-confirmation test
-- route (src/routes/test-order-email.tsx + src/lib/test-order-email.endpoint.ts).
-- A Cloudflare Worker has no persistent memory or filesystem between
-- requests/isolates, so "only allow this once" has to be enforced with a
-- durable row, not an in-memory flag. Insert-once via primary key conflict
-- is the check.
--
-- This whole table (and the route/endpoint that use it) is TEMPORARY.
-- Safe to drop once you've confirmed the branded email renders correctly:
--   drop table if exists public.test_email_usage;

create table if not exists public.test_email_usage (
  id text primary key,
  used_at timestamptz not null default now()
);

alter table public.test_email_usage enable row level security;

-- No public policies: this table is only ever touched by the server-side
-- supabaseAdmin client (service role), never the browser client.
