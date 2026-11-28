import "server-only";

import { createClient } from "@supabase/supabase-js";

/**
 * Privileged server client. Bypasses RLS: callers must check the user's
 * Telegram session and admin role before performing protected operations.
 */
export function createSupabaseAdminClient() {
  const url = process.env.SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;

  if (!url || !secretKey) {
    throw new Error(
      "Добавьте SUPABASE_URL и SUPABASE_SECRET_KEY в .env.local и перезапустите Next.js.",
    );
  }

  return createClient(url, secretKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
}
