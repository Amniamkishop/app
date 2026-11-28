import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/auth/session";
import { getSessionUser } from "@/lib/auth/users";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

const reply = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (request.headers.get("X-Admin-Update") !== "1" || request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") return reply({ error: "Недопустимый запрос." }, 403);
  try {
    const token = request.cookies.get(SESSION_COOKIE)?.value;
    const actorId = token ? await verifySession(token) : null;
    if (!actorId) return reply({ error: "Войдите в аккаунт заново." }, 401);
    const actor = await getSessionUser(actorId);
    if (!actor || actor.is_blocked || actor.role !== "admin") return reply({ error: "Доступ только для администратора." }, 403);

    const { id } = await context.params;
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return reply({ error: "Некорректный ID пользователя." }, 400);
    const reader = request.body?.getReader();
    if (!reader) return reply({ error: "Пустой запрос." }, 400);
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 1024) { await reader.cancel(); return reply({ error: "Слишком большой запрос." }, 413); }
      chunks.push(value);
    }
    let body;
    try { body = JSON.parse(Buffer.concat(chunks).toString("utf8")); }
    catch { return reply({ error: "Некорректные данные." }, 400); }
    if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).length !== 1) return reply({ error: "Изменяйте одно поле за раз." }, 400);
    let patch: { role: "admin" | "user" } | { is_blocked: boolean };
    if (Object.hasOwn(body, "role") && (body.role === "admin" || body.role === "user")) patch = { role: body.role };
    else if (Object.hasOwn(body, "is_blocked") && typeof body.is_blocked === "boolean") patch = { is_blocked: body.is_blocked };
    else return reply({ error: "Недопустимая роль или статус блокировки." }, 400);
    if (id.toLowerCase() === actorId.toLowerCase() && (("role" in patch && patch.role !== "admin") || ("is_blocked" in patch && patch.is_blocked))) return reply({ error: "Нельзя понизить свою роль или заблокировать собственный аккаунт." }, 409);

    const { data, error } = await createSupabaseAdminClient().from("users")
      .update({ ...patch, updated_at: new Date().toISOString() }).eq("id", id)
      .select("id,role,is_blocked,updated_at").maybeSingle();
    if (error) return reply({ error: "Не удалось сохранить изменение. Попробуйте ещё раз." }, 503);
    if (!data) return reply({ error: "Пользователь не найден." }, 404);
    return reply({ user: data });
  } catch {
    return reply({ error: "Не удалось сохранить изменение. Попробуйте ещё раз." }, 503);
  }
}
