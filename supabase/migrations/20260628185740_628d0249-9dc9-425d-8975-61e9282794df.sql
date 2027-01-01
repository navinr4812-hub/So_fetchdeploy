CREATE POLICY "No public access to orders"
  ON public.orders FOR ALL
  TO authenticated, anon
  USING (false)
  WITH CHECK (false);