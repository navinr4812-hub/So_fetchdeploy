CREATE TABLE IF NOT EXISTS public.reviews (
  id         uuid        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  image_url  text        NOT NULL,
  status     text        NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.reviews TO anon;
GRANT SELECT ON public.reviews TO authenticated;
GRANT ALL   ON public.reviews TO service_role;

ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can view active reviews"
ON public.reviews FOR SELECT
USING (status = 'active');

CREATE INDEX reviews_status_idx ON public.reviews(status);

NOTIFY pgrst, 'reload schema';
