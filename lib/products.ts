export type ProductFields = { name: string; description: string; images: string[]; stock_quantity: number; sort_order: number };
export type ProductPrice = { id: string; product_id: string; currency_code: string; price: string | number; sale_price: string | number | null };
export type Product = ProductFields & { id: string; is_visible: boolean; created_at: string; updated_at: string; product_prices: ProductPrice[] };

export function objectFields(value: unknown, keys: string[]): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value) || Object.keys(value).some((key) => !keys.includes(key))) throw new Error("Некорректные поля запроса.");
  return value as Record<string, unknown>;
}
export function validId(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}
export function parseProduct(value: unknown): ProductFields {
  const data = objectFields(value, ["name", "description", "images", "stock_quantity", "sort_order"]);
  if (typeof data.name !== "string" || !data.name.trim() || data.name.trim().length > 200) throw new Error("Название должно содержать от 1 до 200 символов.");
  if (typeof data.description !== "string" || data.description.length > 10000) throw new Error("Описание: не более 10 000 символов.");
  if (!Array.isArray(data.images) || data.images.length > 10 || data.images.some((url) => {
    if (typeof url !== "string" || url.length > 2048) return true;
    try { const parsed = new URL(url); return parsed.protocol !== "https:" || !!parsed.username || !!parsed.password; } catch { return true; }
  })) throw new Error("Добавьте до 10 фотографий по HTTPS-ссылкам.");
  if (!Number.isInteger(data.stock_quantity) || Number(data.stock_quantity) < 0 || Number(data.stock_quantity) > 2147483647) throw new Error("Остаток должен быть целым неотрицательным числом.");
  if (!Number.isInteger(data.sort_order) || Number(data.sort_order) < 0 || Number(data.sort_order) > 2147483647) throw new Error("Порядок отображения должен быть целым неотрицательным числом.");
  return { name: data.name.trim(), description: data.description.trim(), images: data.images as string[], stock_quantity: data.stock_quantity as number, sort_order: data.sort_order as number };
}

function decimal(value: unknown): string {
  if (typeof value !== "string") throw new Error("Укажите цену числом.");
  const normalized = value.trim().replace(",", ".");
  if (!/^\d{1,12}(\.\d{1,8})?$/.test(normalized)) throw new Error("Цена: до 12 цифр до точки и до 8 после неё.");
  return normalized;
}
function scaled(value: string) {
  const [integer, fraction = ""] = value.split(".");
  return BigInt(integer) * BigInt(100000000) + BigInt(fraction.padEnd(8, "0"));
}
export function parsePrice(value: unknown) {
  const data = objectFields(value, ["currency_code", "price", "sale_price"]);
  if (typeof data.currency_code !== "string" || !/^[A-Z][A-Z0-9]{1,15}$/.test(data.currency_code.trim().toUpperCase())) throw new Error("Укажите код валюты: MDL, USD, EUR, USDT, BTC и т. п.");
  const price = decimal(data.price);
  const sale_price = data.sale_price === null || data.sale_price === "" ? null : decimal(data.sale_price);
  if (scaled(price) <= BigInt(0)) throw new Error("Цена должна быть больше нуля.");
  if (sale_price !== null && (scaled(sale_price) <= BigInt(0) || scaled(sale_price) >= scaled(price))) throw new Error("Скидочная цена должна быть больше нуля и меньше обычной.");
  return { currency_code: data.currency_code.trim().toUpperCase(), price, sale_price };
}

export function priceInput(value: string | number | null): string {
  if (value === null) return "";
  return typeof value === "number" ? value.toLocaleString("en-US", { useGrouping: false, maximumFractionDigits: 8 }) : value;
}
