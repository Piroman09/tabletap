"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseEnv } from "@/lib/env";

let browserClient: SupabaseClient | undefined;

export function createClient(): SupabaseClient {
  if (!browserClient) {
    const { url, anonKey } = supabaseEnv();
    browserClient = createBrowserClient(url, anonKey);
  }
  return browserClient;
}

/**
 * Realtime validates postgres_changes filters using the role on the channel
 * join. Supabase's initial join can race the browser session load and arrive
 * as anon, which has no column privileges. Set the token before subscribing.
 */
export async function ensureRealtimeAuth(
  supabase: SupabaseClient = createClient(),
): Promise<boolean> {
  const { data, error } = await supabase.auth.getSession();

  if (error) {
    console.error("Could not read session for Realtime", error);
    return false;
  }

  const token = data.session?.access_token;
  if (!token) return false;

  try {
    await supabase.realtime.setAuth(token);
    return true;
  } catch (error) {
    console.error("Could not authenticate Realtime", error);
    return false;
  }
}
