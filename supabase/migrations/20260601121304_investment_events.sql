CREATE TABLE public.investment_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  property_id UUID REFERENCES public.properties(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  amount NUMERIC(14,2),
  old_amount NUMERIC(14,2),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes for fast querying
CREATE INDEX investment_events_user_id_idx ON public.investment_events(user_id);
CREATE INDEX investment_events_property_id_idx ON public.investment_events(property_id);
CREATE INDEX investment_events_occurred_at_idx ON public.investment_events(occurred_at DESC);

-- RLS
ALTER TABLE public.investment_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own events all" ON public.investment_events FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
