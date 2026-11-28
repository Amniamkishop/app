import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/auth/session";
import { getSessionUser } from "@/lib/auth/users";
import { CheckoutError, parseCheckout } from "@/lib/checkout";
import { submitCheckout } from "@/lib/checkout-server";

const reply = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
export async function POST(request: NextRequest) {
  if (request.headers.get("X-Checkout") !== "1" || request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") return reply({ error: "Недопустимый запрос." }, 403);
  try {
    const token = request.cookies.get(SESSION_COOKIE)?.value;
    const id = token ? await verifySession(token) : null;
    const buyer = id ? await getSessionUser(id) : null;
    if (!buyer) return reply({ error: "Для оформления заказа войдите через Telegram." }, 401);
    const reader = request.body?.getReader();
    if (!reader) return reply({ error: "Пустой запрос." }, 400);
    const parts: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 32768) { await reader.cancel(); return reply({ error: "Слишком большой заказ." }, 413); }
      parts.push(value);
    }
    let input;
    try { input = parseCheckout(JSON.parse(Buffer.concat(parts).toString("utf8"))); }
    catch (error) { return reply({ error: error instanceof SyntaxError ? "Некорректный JSON." : error instanceof Error ? error.message : "Проверьте данные заказа." }, 400); }
    return reply(await submitCheckout(input, buyer));
  } catch (error) {
    return reply({ error: error instanceof CheckoutError ? error.message : "Не удалось отправить заказ. Корзина сохранена.", ...(error instanceof CheckoutError && error.products ? { products: error.products } : {}) }, error instanceof CheckoutError ? error.status : 503);
  }
}
