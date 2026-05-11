import { createClient } from '@supabase/supabase-js'

const supabaseProjectId = import.meta.env.VITE_SUPABASE_PROJECT_ID
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || (supabaseProjectId ? `https://${supabaseProjectId}.supabase.co` : undefined)
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseAnonKey) {
    console.error('Supabase URL or Anon Key is missing. Check your .env file.')
}

// Switching to 'implicit' flow for the highest level of compatibility 
// with local environments and various browser extensions/adblockers.
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
        persistSession: true,
        detectSessionInUrl: true,
        autoRefreshToken: true,
        flowType: 'implicit'
    }
})
