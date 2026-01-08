import { createClient, SupabaseClient } from '@supabase/supabase-js';

/**
 * Frontend Supabase client
 * Uses publishable key for client-side access with RLS policies
 */
let supabaseClient: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient {
    if (supabaseClient) {
        return supabaseClient;
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    // Use NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (frontend-safe key)
    const supabasePublishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

    if (!supabaseUrl || !supabasePublishableKey) {
        throw new Error(
            'Supabase credentials not configured. ' +
            'Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local'
        );
    }

    supabaseClient = createClient(supabaseUrl, supabasePublishableKey, {
        auth: {
            persistSession: false, // We're not using auth, just database access
        },
    });

    return supabaseClient;
}

/**
 * Check if Supabase is configured
 */
export function isSupabaseConfigured(): boolean {
    return !!(
        process.env.NEXT_PUBLIC_SUPABASE_URL &&
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    );
}

