-- PrimeWater Smart CSM: FINAL BULLETPROOF DATABASE REPAIR SCRIPT v5
-- Copy and paste this into your Supabase SQL Editor and click RUN.

-- 1. Create the system_settings table
CREATE TABLE IF NOT EXISTS public.system_settings (
    key TEXT PRIMARY KEY,
    value JSONB NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT now(),
    updated_by UUID REFERENCES auth.users(id)
);

-- Seed default AI Config
INSERT INTO public.system_settings (key, value)
VALUES ('ai_config', '{
    "mascotName": "Aqua",
    "welcomeMessage": "Hello! I am Aqua, your PrimeWater assistant. How can I help you today?",
    "isMaintenance": false
}')
ON CONFLICT (key) DO NOTHING;

-- 2. Create the announcements table
CREATE TABLE IF NOT EXISTS public.announcements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'Maintenance',
    is_active BOOLEAN DEFAULT true,
    target_barangay TEXT,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- 3. Create the notifications table
CREATE TABLE IF NOT EXISTS public.notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    type TEXT DEFAULT 'info',
    is_read BOOLEAN DEFAULT false,
    link TEXT,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- 4. Create the messages table
CREATE TABLE IF NOT EXISTS public.messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sender_id UUID REFERENCES auth.users(id),
    recipient_id UUID REFERENCES auth.users(id),
    content TEXT NOT NULL,
    status TEXT DEFAULT 'sent',
    created_at TIMESTAMPTZ DEFAULT now()
);

-- 5. Create the live_locations table
CREATE TABLE IF NOT EXISTS public.live_locations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    user_name TEXT,
    latitude FLOAT8 NOT NULL,
    longitude FLOAT8 NOT NULL,
    last_updated TIMESTAMPTZ DEFAULT now(),
    UNIQUE(user_id)
);

-- 6. Create the incidents table if it doesn't exist
CREATE TABLE IF NOT EXISTS public.incidents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    type TEXT,
    location TEXT,
    description TEXT,
    severity TEXT,
    status TEXT DEFAULT 'Pending',
    user_id UUID REFERENCES auth.users(id),
    user_name TEXT,
    contact_number TEXT,
    latitude FLOAT8,
    longitude FLOAT8,
    evidence_url TEXT,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- Ensure all columns exist in incidents (in case table existed but was incomplete)
DO $$ 
BEGIN 
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='incidents' AND column_name='latitude') THEN
        ALTER TABLE public.incidents ADD COLUMN latitude FLOAT8;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='incidents' AND column_name='longitude') THEN
        ALTER TABLE public.incidents ADD COLUMN longitude FLOAT8;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='incidents' AND column_name='evidence_url') THEN
        ALTER TABLE public.incidents ADD COLUMN evidence_url TEXT;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='incidents' AND column_name='user_name') THEN
        ALTER TABLE public.incidents ADD COLUMN user_name TEXT;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='incidents' AND column_name='contact_number') THEN
        ALTER TABLE public.incidents ADD COLUMN contact_number TEXT;
    END IF;
END $$;

-- 7. Fix Profiles Table
DO $$ 
BEGIN 
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='profiles' AND column_name='account_no') THEN
        ALTER TABLE public.profiles ADD COLUMN account_no TEXT;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='profiles' AND column_name='role') THEN
        ALTER TABLE public.profiles ADD COLUMN role TEXT DEFAULT 'customer';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='profiles' AND column_name='barangay') THEN
        ALTER TABLE public.profiles ADD COLUMN barangay TEXT;
    END IF;
END $$;

-- 8. Enable Row Level Security (RLS)
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.live_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- 9. Setup Policies
-- Incidents
DROP POLICY IF EXISTS "Anyone can submit incidents" ON incidents;
CREATE POLICY "Anyone can submit incidents" ON incidents FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can view own incidents" ON incidents;
CREATE POLICY "Users can view own incidents" ON incidents FOR SELECT TO authenticated USING (auth.uid() = user_id OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'));

-- Announcements
DROP POLICY IF EXISTS "Anyone can view active announcements" ON announcements;
CREATE POLICY "Anyone can view active announcements" ON announcements FOR SELECT USING (is_active = true);

-- Profiles
DROP POLICY IF EXISTS "Users can view own profile" ON profiles;
CREATE POLICY "Users can view own profile" ON profiles FOR SELECT TO authenticated USING (auth.uid() = id OR role = 'admin');

-- 10. Create Storage Buckets (FIXES: Upload 400 Errors)
-- This snippet works if the 'storage' extension is enabled
DO $$
BEGIN
    INSERT INTO storage.buckets (id, name, public)
    VALUES ('incidents', 'incidents', true), ('avatars', 'avatars', true)
    ON CONFLICT (id) DO NOTHING;

    -- Storage Policies
    DROP POLICY IF EXISTS "Public Access" ON storage.objects;
    CREATE POLICY "Public Access" ON storage.objects FOR SELECT USING (bucket_id = 'incidents' OR bucket_id = 'avatars');

    DROP POLICY IF EXISTS "Authenticated Upload" ON storage.objects;
    CREATE POLICY "Authenticated Upload" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'incidents' OR bucket_id = 'avatars');
END $$;

-- 11. Enable Realtime
DO $$ 
BEGIN 
    IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.announcements, public.incidents, public.notifications, public.messages;
    END IF;
EXCEPTION WHEN OTHERS THEN 
    -- Ignore if tables already in publication
END $$;

-- 12. Audit Logs Table (RESTORED)
CREATE TABLE IF NOT EXISTS public.audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id),
    user_email TEXT,
    action TEXT NOT NULL,
    target_table TEXT NOT NULL,
    details TEXT,
    raw_data JSONB,
    severity TEXT DEFAULT 'low',
    category TEXT,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- RLS for audit logs
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can insert audit logs" ON audit_logs;
CREATE POLICY "Anyone can insert audit logs" ON audit_logs FOR INSERT TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "Admins can view audit logs" ON audit_logs;
CREATE POLICY "Admins can view audit logs" ON audit_logs FOR SELECT TO authenticated USING (
    (auth.jwt() ->> 'email') = 'akazayasussy@gmail.com' OR 
    (SELECT role FROM public.profiles WHERE id = auth.uid()) = 'admin'
);

-- Extra Security for System Settings
DROP POLICY IF EXISTS "Admins can manage system settings" ON system_settings;
CREATE POLICY "Admins can manage system settings" ON system_settings 
FOR ALL TO authenticated 
USING (
    (auth.jwt() ->> 'email') = 'akazayasussy@gmail.com' OR 
    EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin')
);

-- Extra Security for Announcements
DROP POLICY IF EXISTS "Admins can manage announcements" ON announcements;
CREATE POLICY "Admins can manage announcements" ON announcements 
FOR ALL TO authenticated 
USING (
    (auth.jwt() ->> 'email') = 'akazayasussy@gmail.com' OR 
    EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin')
);
