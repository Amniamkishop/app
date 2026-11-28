"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ProductCard } from "@/components/product-card";
import type { CatalogPage, CatalogProduct } from "@/lib/catalog";

export function ProductCatalog() {
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [started, setStarted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const pending = useRef<AbortController | null>(null);
  const sentinel = useRef<HTMLDivElement>(null);

  const load = useCallback(async (next: string | null) => {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/products${next ? `?cursor=${encodeURIComponent(next)}` : ""}`, { signal: controller.signal, cache: "no-store" });
      if (!response.ok) throw new Error();
      const page: CatalogPage = await response.json();
      if (controller.signal.aborted) return;
      setProducts((previous) => {
        const known = new Set(previous.map((item) => item.id));
        return next ? [...previous, ...page.products.filter((item) => !known.has(item.id))] : page.products;
      });
      setCursor(page.nextCursor);
      setStarted(true);
    } catch {
      if (!controller.signal.aborted) setError("Не удалось загрузить товары. Попробуйте ещё раз.");
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(null), 0);
    return () => { window.clearTimeout(timer); pending.current?.abort(); pending.current = null; };
  }, [load]);

  useEffect(() => {
    if (!started || !cursor || loading || error || !sentinel.current || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) void load(cursor);
    }, { rootMargin: "0px 0px 300px 0px" });
    observer.observe(sentinel.current);
    return () => observer.disconnect();
  }, [cursor, error, load, loading, started]);

  return <section aria-label="Каталог товаров" className="mx-auto w-full max-w-3xl space-y-6">
    <h1 className="text-2xl font-semibold tracking-tight">Товары</h1>
    <div className="grid grid-cols-2 gap-3 sm:gap-5" aria-busy={loading}>
      {products.map((product) => <ProductCard key={product.id} product={product} wide={products.length === 1 && !cursor} />)}
      {loading && Array.from({ length: started ? 2 : 4 }, (_, index) => <div key={`skeleton-${index}`} aria-hidden="true" className="overflow-hidden rounded-3xl border border-border/60 bg-card motion-safe:animate-pulse"><div className="aspect-square bg-muted" /><div className="space-y-3 p-4"><div className="h-4 w-4/5 rounded bg-muted" /><div className="h-4 w-1/2 rounded bg-muted" /></div></div>)}
    </div>
    {!loading && started && !products.length && <p className="rounded-3xl border border-border/60 bg-card p-8 text-center text-muted-foreground">Скоро здесь появятся товары.</p>}
    <div ref={sentinel} className="flex min-h-12 flex-col items-center gap-3">
      {loading && <p role="status" className="text-sm text-muted-foreground">Загружаем товары…</p>}
      {error && <p role="alert" className="text-center text-sm text-destructive">{error}</p>}
      {!loading && (error || cursor) && <button type="button" onClick={() => void load(cursor)} className="rounded-full border border-border bg-card px-6 py-3 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring">{error ? "Попробовать снова" : "Показать ещё"}</button>}
    </div>
  </section>;
}
