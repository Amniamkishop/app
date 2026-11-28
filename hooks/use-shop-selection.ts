"use client";

import { useSyncExternalStore } from "react";
import type { CatalogProduct } from "@/lib/catalog";
import { clampCartQuantity } from "@/lib/cart-quantity";

type SelectedProduct = CatalogProduct & { quantity?: number; currency_code?: string };

type Selection = "cart" | "saved";
const eventName = "shop-selection-change";
const key = (kind: Selection) => `amniamki:${kind}:v1`;
function subscribe(listener: () => void) {
  window.addEventListener("storage", listener);
  window.addEventListener(eventName, listener);
  return () => { window.removeEventListener("storage", listener); window.removeEventListener(eventName, listener); };
}
function snapshot(kind: Selection) {
  try { return localStorage.getItem(key(kind)) ?? "[]"; } catch { return "[]"; }
}
function read(raw: string): SelectedProduct[] {
  try {
    const items = JSON.parse(raw);
    if (!Array.isArray(items)) return [];
    return items.filter((item): item is CatalogProduct => item && typeof item.id === "string" && typeof item.name === "string" && Array.isArray(item.images) && item.images.every((image: unknown) => typeof image === "string") && Number.isInteger(item.stock_quantity) && Array.isArray(item.product_prices) && item.product_prices.every((price: CatalogProduct["product_prices"][number]) => price && typeof price.currency_code === "string" && Number.isFinite(Number(price.price)) && (price.sale_price === null || Number.isFinite(Number(price.sale_price)))));
  } catch { return []; }
}

export function useShopSelection(kind: Selection) {
  const raw = useSyncExternalStore(subscribe, () => snapshot(kind), () => "[]");
  const products = read(raw).map((product) => kind === "cart" ? { ...product, quantity: clampCartQuantity(product.quantity, product.stock_quantity) } : product);
  function update(product: CatalogProduct, selected: boolean, quantity = 1, currency?: string): boolean {
    const count = clampCartQuantity(quantity, product.stock_quantity);
    if (kind === "cart" && selected && count === 0) return false;
    const current = read(snapshot(kind));
    const existing = current.find((item) => item.id === product.id);
    const requestedCurrency = currency ?? existing?.currency_code;
    const currency_code = product.product_prices.some((price) => price.currency_code === requestedCurrency) ? requestedCurrency : undefined;
    const entry = kind === "cart" ? { ...product, quantity: count, currency_code } : product;
    const next = !selected ? current.filter((item) => item.id !== product.id)
      : existing ? current.map((item) => item.id === product.id ? entry : item) : [...current, entry];
    try {
      localStorage.setItem(key(kind), JSON.stringify(next));
      window.dispatchEvent(new Event(eventName));
      return true;
    } catch { return false; }
  }
  function completeOrder(ordered: SelectedProduct[]): boolean {
    try {
      const next = read(snapshot(kind)).flatMap((item) => {
        const sent = ordered.find((product) => product.id === item.id);
        if (!sent) return [item];
        const quantity = clampCartQuantity(item.quantity, item.stock_quantity) - clampCartQuantity(sent.quantity, sent.stock_quantity);
        return quantity > 0 ? [{ ...item, quantity }] : [];
      });
      localStorage.setItem(key(kind), JSON.stringify(next));
      window.dispatchEvent(new Event(eventName));
      return true;
    } catch { return false; }
  }
  function refreshOrder(ordered: SelectedProduct[], fresh: CatalogProduct[]): boolean {
    try {
      const next = read(snapshot(kind)).map((item) => {
        if (!ordered.some((product) => product.id === item.id)) return item;
        const current = fresh.find((product) => product.id === item.id);
        return current ? { ...current, quantity: clampCartQuantity(item.quantity, current.stock_quantity), currency_code: item.currency_code }
          : { ...item, stock_quantity: 0, quantity: 0 };
      });
      localStorage.setItem(key(kind), JSON.stringify(next));
      window.dispatchEvent(new Event(eventName));
      return true;
    } catch { return false; }
  }
  return { products, update, completeOrder, refreshOrder };
}
