import type { CatalogProduct } from "@/lib/catalog";
import { clampCartQuantity } from "@/lib/cart-quantity";

export type CartItem = CatalogProduct & { quantity?: number; currency_code?: string };
const scale = BigInt(100000000);

export function cartPrices(product: CatalogProduct) {
  return [...product.product_prices].sort((a, b) => a.currency_code === b.currency_code ? 0 : a.currency_code === "MDL" ? -1 : b.currency_code === "MDL" ? 1 : a.currency_code.localeCompare(b.currency_code));
}
export function selectedCartPrice(item: CartItem) {
  const prices = cartPrices(item);
  return prices.find((price) => price.currency_code === item.currency_code) ?? prices[0];
}
export function moneyUnits(value: string | number): bigint | null {
  const text = typeof value === "number" ? value.toLocaleString("en-US", { useGrouping: false, maximumFractionDigits: 8 }) : value;
  if (!/^\d{1,12}(\.\d{1,8})?$/.test(text)) return null;
  const [whole, fraction = ""] = text.split(".");
  return BigInt(whole) * scale + BigInt(fraction.padEnd(8, "0"));
}
export function formatCartMoney(units: bigint) {
  const whole = (units / scale).toLocaleString("ru-RU");
  const fraction = (units % scale).toString().padStart(8, "0").replace(/0+$/, "");
  return fraction ? `${whole},${fraction}` : whole;
}
export function cartTotals(items: CartItem[]) {
  const totals = new Map<string, bigint>();
  let count = 0;
  let unpriced = 0;
  for (const item of items) {
    const quantity = clampCartQuantity(item.quantity, item.stock_quantity);
    count += quantity;
    const price = selectedCartPrice(item);
    const units = price ? moneyUnits(price.sale_price ?? price.price) : null;
    if (!price || units === null) { unpriced++; continue; }
    if (quantity) totals.set(price.currency_code, (totals.get(price.currency_code) ?? BigInt(0)) + units * BigInt(quantity));
  }
  return { totals: [...totals].sort(([a], [b]) => a === b ? 0 : a === "MDL" ? -1 : b === "MDL" ? 1 : a.localeCompare(b)), count, unpriced };
}
