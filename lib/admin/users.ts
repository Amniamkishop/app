import "server-only";

import { requireAdmin } from "@/lib/auth/admin";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { USER_COLUMNS } from "@/lib/auth/users";

export type AdminUser = {
  id: string;
  telegram_id: number | null;
  first_name: string | null;
  last_name: string | null;
  username: string | null;
  photo_url: string | null;
  language_code: string | null;
  is_premium: boolean | null;
  allows_write_to_pm: boolean | null;
  role: string;
  is_blocked: boolean;
  created_at: string;
  updated_at: string | null;
  last_login_at: string | null;
};

const rolePriority: Record<string, number> = { admin: 0, user: 1 };

export function compareUsers(a: AdminUser, b: AdminUser) {
  return (rolePriority[a.role] ?? 2) - (rolePriority[b.role] ?? 2)
    || a.role.localeCompare(b.role)
    || Date.parse(b.created_at) - Date.parse(a.created_at)
    || a.id.localeCompare(b.id);
}

export async function getAdminUsers(): Promise<AdminUser[]> {
  await requireAdmin();
  const client = createSupabaseAdminClient();
  const users: AdminUser[] = [];
  // Fetch all batches: a single Supabase query can silently cap the result.
  for (;;) {
    const { data, error, count } = await client.from("users")
      .select(USER_COLUMNS, { count: "exact" })
      .order("id", { ascending: true })
      .range(users.length, users.length + 499);
    if (error || !data || count === null) throw new Error("Could not load admin users");
    if (data.length === 0) break;
    users.push(...data as AdminUser[]);
    if (users.length >= count) break;
  }
  return users.sort(compareUsers);
}
