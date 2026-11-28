import "server-only";

import type { User } from "@tma.js/sdk";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export const USER_COLUMNS = "id,telegram_id,first_name,last_name,username,photo_url,language_code,is_premium,allows_write_to_pm,role,is_blocked,created_at,updated_at,last_login_at";

export async function saveTelegramUser(user: User) {
  const now = new Date().toISOString();
  // Only verified Telegram profile fields. Never overwrite role or is_blocked.
  const { data, error } = await createSupabaseAdminClient().from("users").upsert({
    telegram_id: user.id,
    first_name: user.first_name,
    last_name: user.last_name ?? null,
    username: user.username ?? null,
    photo_url: user.photo_url ?? null,
    language_code: user.language_code ?? null,
    is_premium: user.is_premium ?? false,
    allows_write_to_pm: user.allows_write_to_pm ?? false,
    updated_at: now,
    last_login_at: now,
  }, { onConflict: "telegram_id", defaultToNull: false }).select(USER_COLUMNS).single();
  if (error) throw new Error("Could not save Telegram user");
  return data;
}

export async function getSessionUser(userId: string) {
  const { data, error } = await createSupabaseAdminClient().from("users")
    .select(USER_COLUMNS).eq("id", userId).eq("is_blocked", false).maybeSingle();
  if (error) throw new Error("Could not read session user");
  return data;
}
