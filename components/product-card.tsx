"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { IoCartOutline, IoCheckmarkOutline, IoHeart, IoHeartOutline, IoImageOutline } from "react-icons/io5";
import type { CatalogProduct } from "@/lib/catalog";
import { useShopSelection } from "@/hooks/use-shop-selection";
import { Button } from "./ui/button";

function amount(value: string | number) {
  return Number(value).toLocaleString("ru-RU", { maximumFractionDigits: 8 });
}

export function ProductCard({ product, wide = false, inCartPage = false }: { product: CatalogProduct; wide?: boolean; inCartPage?: boolean }) {
  const cart = useShopSelection("cart");
  const saved = useShopSelection("saved");
  const [error, setError] = useState(false);
  const isSaved = saved.products.some((item) => item.id === product.id);
  const inCart = cart.products.some((item) => item.id === product.id);
  const available = product.stock_quantity > 0;
  const prices = [...product.product_prices].sort((a, b) => a.currency_code === b.currency_code ? 0 : a.currency_code === "MDL" ? -1 : b.currency_code === "MDL" ? 1 : a.currency_code.localeCompare(b.currency_code));
  const first = prices[0];
  const actionClass = "relative z-20 inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-card px-3 py-2 text-xs font-bold text-card-foreground shadow-sm transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50 sm:px-5 sm:text-sm";

  return (
    <article className={`relative isolate flex min-w-0 flex-col overflow-hidden rounded-[1.75rem] border-[5px] border-card bg-zinc-400 text-white shadow-[0_8px_24px_-12px_rgb(0_0_0/0.3)] [font-family:Arial,Helvetica,sans-serif] ${wide ? "col-span-2 min-h-96 sm:min-h-[30rem]" : "min-h-72 sm:min-h-96"}`}>
      <Link href={`/products/${product.id}`} prefetch={false} aria-label={`Подробнее о товаре ${product.name}`} className="absolute inset-0 z-10 rounded-[1.4rem] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white" />
      {product.images[0] ? <Image src={product.images[0]} alt={product.name} fill unoptimized loading="lazy" sizes={wide ? "(max-width: 768px) 100vw, 768px" : "(max-width: 768px) 50vw, 384px"} className="object-cover" /> : <div className="absolute inset-0 flex items-center justify-center bg-linear-to-br from-slate-300 to-slate-500"><IoImageOutline className="size-14 text-white/70" aria-label="Нет фотографии" /></div>}
      <Button
        aria-label={isSaved ? `Убрать ${product.name} из сохранённых` : `Сохранить ${product.name}`}
        aria-pressed={isSaved}
        onClick={() => setError(!saved.update(product, !isSaved))}
        className="absolute top-1.5 right-1.5 z-20 size-10 rounded-full text-white transition-colors aria-pressed:text-rose-400 bg-background/70 hover:bg-background/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50">
        {isSaved ? <IoHeart className="size-6" /> : <IoHeartOutline className="size-6" />}
      </Button>
      <div className="relative mt-auto pt-16">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-linear-to-b from-transparent via-black/40 to-black/75" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 backdrop-blur-xl mask-[linear-gradient(to_bottom,transparent,black_75%)]" />

        <div className="relative space-y-2 p-3 sm:space-y-2.5 sm:p-4">
          <h2 className="wrap-break-words text-2xl font-bold leading-snug text-white" title={product.name}>{product.name}</h2>

          {inCartPage && <p className="text-sm font-semibold text-white">Количество: {cart.products.find((item) => item.id === product.id)?.quantity ?? 1} шт. · Цена за 1 шт.</p>}
          {prices.length > 1 && <div className="flex flex-wrap gap-x-2 gap-y-1 text-xs font-semibold text-white drop-shadow-sm">{prices.slice(1).map((price) => <span key={price.currency_code}>{amount(price.sale_price ?? price.price)} {price.currency_code}</span>)}</div>}
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-2 pt-1">
            <div className="min-w-0">
              {first ? 
                <p className="flex flex-wrap items-baseline text-2xl font-bold text-white">
                  {amount(first.sale_price ?? first.price)} {first.currency_code}
                </p>
                :
                <p className="text-xs text-white/80">
                  Цена уточняется
                </p>
              }
            </div>
            {inCartPage ? <button type="button" className={actionClass} onClick={() => setError(!cart.update(product, false))}>Убрать</button>
              : inCart ? <Link href="/cart" className={actionClass}><IoCheckmarkOutline aria-hidden="true" className="size-4 shrink-0" />В корзине</Link>
                : <button type="button" disabled={!available || !first} className={actionClass} onClick={() => setError(!cart.update(product, true))}><IoCartOutline aria-hidden="true" className="size-4 shrink-0 sm:size-5" />В корзину</button>}
          </div>
          {error && <p role="alert" className="text-xs text-white">Не удалось сохранить. Проверьте доступ к хранилищу браузера.</p>}
        </div>
      </div>
    </article>
  );
}
