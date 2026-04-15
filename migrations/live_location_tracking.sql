-- Create live_locations table for real-time tracking
CREATE TABLE IF NOT EXISTS public.live_locations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    user_name TEXT,
    latitude FLOAT8 NOT NULL,
    longitude FLOAT8 NOT NULL,
    last_updated TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id)
);

-- Enable RLS
ALTER TABLE public.live_locations ENABLE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY "Users can update their own location" 
ON public.live_locations FOR ALL 
USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all locations" 
ON public.live_locations FOR SELECT 
USING (
    EXISTS (
        SELECT 1 FROM public.profiles 
        WHERE id = auth.uid() AND role = 'admin'
    )
);

-- Function to prune old locations
CREATE OR REPLACE FUNCTION prune_old_locations() RETURNS void AS $$
BEGIN
    DELETE FROM public.live_locations 
    WHERE last_updated < NOW() - INTERVAL '5 minutes';
END;
$$ LANGUAGE plpgsql;
