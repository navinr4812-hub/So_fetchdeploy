ALTER TABLE public.orders 
ADD COLUMN IF NOT EXISTS fulfillment_status text NOT NULL DEFAULT 'pending',
ADD COLUMN IF NOT EXISTS notes text;