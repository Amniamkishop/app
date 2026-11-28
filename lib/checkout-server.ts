import "server-only";
import { createHash } from "node:crypto";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { CheckoutError, priceCheckout, splitOrderMessage, type CheckoutInput } from "@/lib/checkout";
import type { CatalogProduct } from "@/lib/catalog";

type Buyer = { id: string; telegram_id: number | string; username?: string | null };
type Snapshot = { messages: string[]; contactUrl: string };
type StoredOrder = { id: string; user_id: string; fingerprint: string; status: string; snapshot: Snapshot };

export async function sendOrderToAdmin(token: string, chatId: string, snapshot: Snapshot): Promise<"sent" | "failed" | "uncertain"> {
  let sentParts = 0;
  for (const [index, text] of snapshot.messages.entries()) {
    try {
      const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: "POST", headers: { "Content-Type": "application/json" }, cache: "no-store", signal: AbortSignal.timeout(15000),
        body: JSON.stringify({ chat_id: chatId, text, link_preview_options: { is_disabled: true },
          ...(index === snapshot.messages.length - 1 ? { reply_markup: { inline_keyboard: [[{ text: "Написать покупателю", url: snapshot.contactUrl }]] } } : {}) }),
      });
      const result = await response.json();
      if (!response.ok || result.ok !== true) return sentParts || response.status >= 500 ? "uncertain" : "failed";
      sentParts++;
    } catch { return "uncertain"; }
  }
  return "sent";
}

export async function submitCheckout(input: CheckoutInput, buyer: Buyer) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) throw new CheckoutError("Отправка заказов временно недоступна.", 503);
  if (!/^[1-9]\d{0,15}$/.test(String(buyer.telegram_id))) throw new CheckoutError("Для заказа войдите через Telegram.", 401);
  const db = createSupabaseAdminClient();
  const { request_id: id, ...payload } = input;
  const fingerprint = createHash("sha256").update(JSON.stringify(payload)).digest("hex");
  const existing = await db.from("shop_orders").select("id,user_id,fingerprint,status,snapshot").eq("id", id).maybeSingle();
  if (existing.error) throw new CheckoutError("Хранилище заказов временно недоступно.", 503);
  const order = existing.data as StoredOrder | null;
  if (order) {
    if (order.user_id !== buyer.id || order.fingerprint !== fingerprint) throw new CheckoutError("Этот номер уже использован для другого заказа.", 409);
    if (order.status === "sent") return { order_id: id };
    if (order.status !== "failed") throw new CheckoutError(`Заказ ${id} уже отправляется или ожидает проверки доставки. Не отправляйте его заново — свяжитесь с администратором.`, 409);
  }
  const admins = await db.from("users").select("telegram_id").eq("role", "admin").eq("is_blocked", false);
  if (admins.error) throw new CheckoutError("Не удалось получить получателей заказа.", 503);
  const recipients = [...new Set((admins.data ?? []).map((admin) => String(admin.telegram_id)).filter((id) => /^[1-9]\d{0,15}$/.test(id)))];
  if (!recipients.length) throw new CheckoutError("Нет доступного администратора для приёма заказов.", 503);
  const recent = await db.from("shop_orders").select("id", { count: "exact", head: true }).eq("user_id", buyer.id).gte("created_at", new Date(Date.now() - 60000).toISOString());
  if (recent.error) throw new CheckoutError("Не удалось проверить заказ.", 503);
  if ((recent.count ?? 0) >= 3) throw new CheckoutError("Слишком много попыток. Подождите минуту.", 429);
  const products = await db.from("products").select("id,name,description,images,stock_quantity,product_prices(currency_code,price,sale_price)").in("id", input.items.map((item) => item.id)).eq("is_visible", true).gt("stock_quantity", 0);
  if (products.error) throw new CheckoutError("Не удалось проверить наличие товаров.", 503);
  let priced;
  try { priced = priceCheckout(input, products.data as unknown as CatalogProduct[]); }
  catch (error) {
    if (error instanceof CheckoutError) throw new CheckoutError(error.message, error.status, products.data as unknown as CatalogProduct[]);
    throw error;
  }
  const username = buyer.username && /^[A-Za-z0-9_]{1,32}$/.test(buyer.username) ? buyer.username : null;
  const contactUrl = username ? `https://t.me/${username}` : `tg://user?id=${buyer.telegram_id}`;
  const singleLine = (value: string) => value.replace(/[\r\n\u0000-\u001f]/g, " ");
  const text = [
    `Новый заказ ${id}`, `Дата: ${new Date().toISOString()}`, "",
    `Покупатель: ${input.name}`, `Telegram ID: ${buyer.telegram_id}`, `Username: ${username ? `@${username}` : "не указан"}`, `ID аккаунта: ${buyer.id}`,
    `Телефон: ${input.phone}`, `Адрес: ${input.address}`, "", "Товары:",
    ...priced.lines.map((line, index) => `${index + 1}. ${singleLine(line.name)}\n${line.quantity} шт. × ${line.unit} ${line.currency} = ${line.total} ${line.currency}\nID: ${line.id}`),
    "", "Итого:", ...priced.totals.map((total) => `${total.amount} ${total.currency}`), "", "Заявка на доставку. Оплата не получена; остатки не зарезервированы.",
  ].join("\n");
  const snapshot = { messages: splitOrderMessage(text), contactUrl, customer: { ...buyer, name: input.name, phone: input.phone, address: input.address }, ...priced };
  if (order) {
    const claimed = await db.from("shop_orders").update({ status: "sending", snapshot, updated_at: new Date().toISOString() }).eq("id", id).eq("user_id", buyer.id).eq("status", "failed").select("id").maybeSingle();
    if (claimed.error || !claimed.data) throw new CheckoutError("Заказ уже обрабатывается. Подождите.", 409);
  } else {
    const inserted = await db.from("shop_orders").insert({ id, user_id: buyer.id, fingerprint, snapshot, status: "sending" });
    if (inserted.error) throw new CheckoutError(inserted.error.code === "23505" ? "Заказ уже обрабатывается. Подождите." : "Не удалось сохранить заказ.", inserted.error.code === "23505" ? 409 : 503);
  }
  const results = await Promise.all(recipients.map(async (recipient) => ({ recipient, status: await sendOrderToAdmin(token, recipient, snapshot) })));
  const notified = results.filter((result) => result.status === "sent").map((result) => result.recipient);
  const status = notified.length ? "sent" : results.some((result) => result.status === "uncertain") ? "uncertain" : "failed";
  const saved = await db.from("shop_orders").update({ status, notified_admin_ids: notified, updated_at: new Date().toISOString() }).eq("id", id).eq("user_id", buyer.id);
  if (status === "sent") return { order_id: id };
  if (saved.error || status === "uncertain") throw new CheckoutError(`Не удалось подтвердить доставку заказа ${id}. Свяжитесь с администратором перед повторной отправкой.`, 409);
  throw new CheckoutError("Бот не смог доставить заказ администраторам. Попробуйте позже.", 503);
}
