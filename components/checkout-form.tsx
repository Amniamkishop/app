"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { IoPaperPlaneOutline } from "react-icons/io5";
import { PhoneInput } from "@/components/ui/phone-input";
import { toast } from "@/components/ui/toast";
import { selectedCartPrice, type CartItem } from "@/lib/cart-totals";
import { priceInput } from "@/lib/products";
import { parseCheckout } from "@/lib/checkout";
import type { CatalogProduct } from "@/lib/catalog";

export function CheckoutForm({ products, busy, setBusy, onComplete, onRefresh }: { products: CartItem[]; busy: boolean; setBusy: (value: boolean) => void; onComplete: (items: CartItem[]) => boolean; onRefresh: (items: CartItem[], fresh: CatalogProduct[]) => boolean }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", phone: "", address: "" });
  const [error, setError] = useState("");
  const submitting = useRef(false);
  const dirty = useRef(false);
  const lastRequest = useRef<{ payload: string; id: string } | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch("/api/profile", { signal: controller.signal, cache: "no-store" });
        if (!response.ok) return;
        const { profile } = await response.json();
        if (profile && !dirty.current && !controller.signal.aborted) setForm({ name: [profile.first_name, profile.last_name].filter(Boolean).join(" "), phone: profile.phone ?? "", address: profile.address ?? "" });
      } catch { /* The customer can enter delivery details manually. */ }
    }
    void load();
    return () => controller.abort();
  }, []);
  function edit(key: keyof typeof form, value: string) { dirty.current = true; setForm((current) => ({ ...current, [key]: value })); }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError("");
    const ordered = products.map((product) => ({ ...product }));
    try {
      const payload = { ...form, items: ordered.map((product) => {
        const price = selectedCartPrice(product);
        return { id: product.id, quantity: product.quantity ?? 1, currency_code: price?.currency_code ?? "", unit_price: priceInput(price?.sale_price ?? price?.price ?? null) };
      }).sort((a, b) => a.id.localeCompare(b.id)) };
      const serialized = JSON.stringify(payload);
      if (!lastRequest.current) {
        try { lastRequest.current = JSON.parse(sessionStorage.getItem("checkout-request") ?? "null"); } catch { /* Use an in-memory request key when storage is unavailable. */ }
      }
      const request = lastRequest.current?.payload === serialized ? lastRequest.current : { payload: serialized, id: crypto.randomUUID() };
      const input = parseCheckout({ ...payload, request_id: request.id });
      lastRequest.current = request;
      try { sessionStorage.setItem("checkout-request", JSON.stringify(request)); } catch { /* In-memory duplicate protection remains active. */ }
      const response = await fetch("/api/orders", { method: "POST", headers: { "Content-Type": "application/json", "X-Checkout": "1" }, body: JSON.stringify(input) });
      const data = await response.json();
      if (!response.ok) {
        if (Array.isArray(data.products) && onRefresh(ordered, data.products)) throw new Error("Корзина обновлена: цены или остатки изменились. Проверьте итог, удалите недоступные товары и подтвердите заказ ещё раз.");
        throw new Error(data.error || "Не удалось отправить заказ.");
      }
      try { sessionStorage.removeItem("checkout-request"); } catch { /* Successful order is already stored on the server. */ }
      const cleared = onComplete(ordered);
      toast.add({ type: "success", title: "Заказ принят", description: "Курьер свяжется с вами.", timeout: 8000 });
      if (!cleared) toast.add({ type: "warning", title: "Заказ отправлен", description: "Не удалось очистить корзину в браузере. Не отправляйте заказ повторно." });
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : "Не удалось отправить заказ. Попробуйте ещё раз.";
      setError(message);
      toast.add({ type: "error", title: "Заказ не подтверждён", description: message, timeout: 10000 });
    } finally { submitting.current = false; setBusy(false); }
  }
  if (!open) return <button type="button" disabled={busy || !products.length || products.some((product) => !selectedCartPrice(product) || (product.quantity ?? 1) < 1)} onClick={() => setOpen(true)} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-primary px-6 py-3 font-bold text-primary-foreground disabled:opacity-40">Оформить заказ</button>;
  return <form onSubmit={submit} className="space-y-4 border-t border-border pt-5">
    <h3 className="text-lg font-bold">Доставка</h3>
    <fieldset disabled={busy} className="min-w-0 space-y-4">
      <label className="block text-sm font-medium">Имя получателя<input required autoComplete="name" maxLength={150} value={form.name} onChange={(event) => edit("name", event.target.value)} className="mt-2 min-h-12 w-full rounded-2xl border border-border bg-background px-4 outline-none focus-visible:ring-2 focus-visible:ring-ring" /></label>
      <div><label htmlFor="checkout-phone" className="text-sm font-medium">Телефон</label><PhoneInput id="checkout-phone" value={form.phone} onChange={(value) => edit("phone", value)} disabled={busy} /></div>
      <label className="block text-sm font-medium">Адрес доставки<input required autoComplete="street-address" minLength={5} maxLength={500} placeholder="Город, улица, дом, квартира" value={form.address} onChange={(event) => edit("address", event.target.value)} className="mt-2 min-h-12 w-full rounded-2xl border border-border bg-background px-4 outline-none focus-visible:ring-2 focus-visible:ring-ring" /></label>
      <p className="text-xs leading-relaxed text-muted-foreground">Отправим заказ и контакты администратору магазина для согласования доставки. Оплата на этом шаге не списывается.</p>
      <button type="submit" className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-primary px-6 py-3 font-bold text-primary-foreground disabled:opacity-50"><IoPaperPlaneOutline className="size-5" />{busy ? "Отправляем…" : "Отправить заказ"}</button>
    </fieldset>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
  </form>;
}
