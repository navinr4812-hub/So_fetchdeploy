-- ─────────────────────────────────────────────────────────────
-- Capture the handwritten-note message at checkout instead of
-- chasing it down over WhatsApp/email after payment. Previously
-- the "Custom Handwritten Note" add-on collected money but no
-- content — the customer was told to expect a follow-up message
-- asking what the note should say, which added friction, risked
-- missing the "ships in 2-3 days" promise if they didn't reply
-- in time, and put manual chase-up work on the one-person team.
-- ─────────────────────────────────────────────────────────────

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS gift_note text;

NOTIFY pgrst, 'reload schema';
