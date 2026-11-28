import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/auth/session";
import { getSessionUser } from "@/lib/auth/users";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { parseProfile, telegramLanguage } from "@/lib/profile";

const columns = "first_name,last_name,phone,address,latitude,longitude,language";
const headers = { "Cache-Control": "no-store" };
const reply = (data: unknown, status = 200) => NextResponse.json(data, { status, headers });

async function sessionUser(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const id = token ? await verifySession(token) : null;
  return id ? getSessionUser(id) : null;
}

export async function GET(request: NextRequest) {
  try {
    const user = await sessionUser(request);
    if (!user) return reply({ error: "Войдите через Telegram, чтобы сохранить профиль." }, 401);
    const { data, error } = await createSupabaseAdminClient().from("user_profiles")
      .select(columns).eq("user_id", user.id).maybeSingle();
    if (error) return reply({ error: "Хранилище профиля недоступно. Попробуйте позже." }, 503);
    return reply({ profile: data ?? {
      first_name: user.first_name ?? "", last_name: user.last_name ?? "", phone: "", address: "",
      latitude: null, longitude: null, language: telegramLanguage(user.language_code),
    } });
  } catch {
    return reply({ error: "Не удалось загрузить профиль. Попробуйте ещё раз." }, 503);
  }
}

export async function PUT(request: NextRequest) {
  // A custom header and JSON content type require a CORS preflight for cross-site writes.
  if (request.headers.get("X-Profile-Update") !== "1" || request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") return reply({ error: "Недопустимый запрос." }, 403);
  try {
    const user = await sessionUser(request);
    if (!user) return reply({ error: "Войдите через Telegram, чтобы сохранить профиль." }, 401);
    const reader = request.body?.getReader();
    if (!reader) return reply({ error: "Пустой запрос." }, 400);
    const parts: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 8192) { await reader.cancel(); return reply({ error: "Слишком большой запрос." }, 413); }
      parts.push(value);
    }
    let profile;
    try {
      profile = parseProfile(JSON.parse(Buffer.concat(parts).toString("utf8")));
    } catch (error) {
      return reply({ error: error instanceof SyntaxError ? "Некорректный JSON." : error instanceof Error ? error.message : "Проверьте данные." }, 400);
    }
    const { data, error } = await createSupabaseAdminClient().from("user_profiles")
      .upsert({ ...profile, user_id: user.id, updated_at: new Date().toISOString() }, { onConflict: "user_id" })
      .select(columns).single();
    if (error) return reply({ error: "Не удалось сохранить профиль. Попробуйте позже." }, 503);
    return reply({ profile: data });
  } catch {
    return reply({ error: "Не удалось сохранить профиль. Попробуйте ещё раз." }, 503);
  }
}
