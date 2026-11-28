import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/auth/session";
import { getSessionUser } from "@/lib/auth/users";

export class ProductApiError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}
export const productReply = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
export function productError(error: unknown) {
  return productReply({ error: error instanceof ProductApiError ? error.message : "Не удалось сохранить данные. Попробуйте ещё раз." }, error instanceof ProductApiError ? error.status : 503);
}
export async function requireProductAdmin(request: NextRequest): Promise<string> {
  if (request.headers.get("X-Admin-Update") !== "1") throw new ProductApiError("Недопустимый запрос.", 403);
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const id = token ? await verifySession(token) : null;
  if (!id) throw new ProductApiError("Войдите в аккаунт заново.", 401);
  const user = await getSessionUser(id);
  if (!user || user.is_blocked || user.role !== "admin") throw new ProductApiError("Доступ только для администратора.", 403);
  return id;
}
export async function adminProductRequest(request: NextRequest): Promise<unknown> {
  await requireProductAdmin(request);
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") throw new ProductApiError("Недопустимый запрос.", 403);
  const reader = request.body?.getReader();
  if (!reader) throw new ProductApiError("Пустой запрос.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 64000) { await reader.cancel(); throw new ProductApiError("Слишком большой запрос.", 413); }
    chunks.push(value);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")); }
  catch { throw new ProductApiError("Некорректный JSON."); }
}
export function validateProductInput<T>(parse: (data: unknown) => T, data: unknown): T {
  try { return parse(data); } catch (error) { throw new ProductApiError(error instanceof Error ? error.message : "Проверьте данные."); }
}
export function databaseError(error: { code?: string } | null) {
  if (!error) return;
  if (error.code === "23505") throw new ProductApiError("Цена в этой валюте уже существует. Отредактируйте существующую строку.", 409);
  if (error.code === "23503") throw new ProductApiError("Товар не найден.", 404);
  if (error.code === "23514" || error.code === "22003") throw new ProductApiError("Данные не соответствуют ограничениям базы. Проверьте цены, остаток и фотографии.");
  throw new ProductApiError("Не удалось сохранить данные. Попробуйте ещё раз.", 503);
}
