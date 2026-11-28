import { objectFields, validId } from "@/lib/products";
import { moneyUnits, formatCartMoney } from "@/lib/cart-totals";
import type { CatalogProduct } from "@/lib/catalog";

export class CheckoutError extends Error {
  constructor(message: string, public status = 400, public products?: CatalogProduct[]) { super(message); }
}
export type CheckoutInput = { request_id: string; name: string; phone: string; address: string; items: { id: string; quantity: number; currency_code: string; unit_price: string }[] };
export function parseCheckout(value: unknown): CheckoutInput {
  const data = objectFields(value, ["request_id", "name", "phone", "address", "items"]);
  if (!validId(data.request_id)) throw new CheckoutError("Некорректный номер запроса.");
  const field = (key: string, min: number, max: number) => {
    const value = data[key];
    if (typeof value !== "string" || value.trim().length < min || value.trim().length > max || /[\u0000-\u001f\u007f]/.test(value)) throw new CheckoutError("Заполните имя, телефон и полный адрес доставки.");
    return value.trim();
  };
  const name = field("name", 1, 150), address = field("address", 5, 500), phone = field("phone", 8, 20);
  if (!/^\+[1-9]\d{6,14}$/.test(phone)) throw new CheckoutError("Укажите телефон с кодом страны.");
  if (!Array.isArray(data.items) || !data.items.length || data.items.length > 50) throw new CheckoutError("В заказе должно быть от 1 до 50 товаров.");
  const ids = new Set<string>();
  const items = data.items.map((value) => {
    const item = objectFields(value, ["id", "quantity", "currency_code", "unit_price"]);
    if (!validId(item.id) || ids.has(item.id) || !Number.isInteger(item.quantity) || Number(item.quantity) < 1 || Number(item.quantity) > 2147483647 || typeof item.currency_code !== "string" || !/^[A-Z][A-Z0-9]{1,15}$/.test(item.currency_code) || typeof item.unit_price !== "string" || moneyUnits(item.unit_price) === null) throw new CheckoutError("Проверьте количество и валюту товаров в корзине.");
    ids.add(item.id);
    return { id: item.id, quantity: item.quantity as number, currency_code: item.currency_code, unit_price: item.unit_price };
  }).sort((a, b) => a.id.localeCompare(b.id));
  return { request_id: data.request_id, name, phone, address, items };
}

export function priceCheckout(input: CheckoutInput, products: CatalogProduct[]) {
  const totals = new Map<string, bigint>();
  const lines = input.items.map((item) => {
    const product = products.find((product) => product.id === item.id);
    if (!product || product.stock_quantity < item.quantity) throw new CheckoutError("Наличие товаров изменилось. Обновите корзину и повторите заказ.", 409);
    const price = product.product_prices.find((price) => price.currency_code === item.currency_code);
    const units = price ? moneyUnits(price.sale_price ?? price.price) : null;
    if (units === null || units <= BigInt(0) || units !== moneyUnits(item.unit_price)) throw new CheckoutError("Цена товара изменилась. Обновите корзину и подтвердите новую сумму.", 409);
    const total = units * BigInt(item.quantity);
    totals.set(item.currency_code, (totals.get(item.currency_code) ?? BigInt(0)) + total);
    return { id: item.id, name: product.name, quantity: item.quantity, currency: item.currency_code, unit: formatCartMoney(units), total: formatCartMoney(total) };
  });
  return { lines, totals: [...totals].map(([currency, units]) => ({ currency, amount: formatCartMoney(units) })) };
}

export function splitOrderMessage(text: string): string[] {
  const chunks: string[] = [];
  let chunk = "";
  for (const line of text.split("\n")) {
    if (chunk.length + line.length + 1 > 3500) { chunks.push(chunk); chunk = ""; }
    chunk += `${line}\n`;
  }
  if (chunk) chunks.push(chunk.trimEnd());
  return chunks;
}
