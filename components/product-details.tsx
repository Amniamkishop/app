"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import { IoAdd, IoRemove, IoCartOutline, IoCheckmarkOutline, IoChevronBack, IoChevronForward, IoHeart, IoHeartOutline, IoImageOutline } from "react-icons/io5";
import type { CatalogProduct } from "@/lib/catalog";
import { clampCartQuantity } from "@/lib/cart-quantity";
import { useShopSelection } from "@/hooks/use-shop-selection";

const amount = (value: string | number) => Number(value).toLocaleString("ru-RU", { maximumFractionDigits: 8 });
const iconButton = "flex size-11 shrink-0 items-center justify-center rounded-full border border-border/60 bg-card text-card-foreground transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-30";

export function ProductDetails({ product }: { product: CatalogProduct }) {
  const cart = useShopSelection("cart");
  const saved = useShopSelection("saved");
  const isSaved = saved.products.some((item) => item.id === product.id);
  const cartItem = cart.products.find((item) => item.id === product.id);
  const [draftQuantity, setDraftQuantity] = useState<number | null>(null);
  const quantity = clampCartQuantity(draftQuantity ?? cartItem?.quantity ?? 1, product.stock_quantity);
  const quantitySaved = cartItem && cartItem.quantity === quantity;
  const [active, setActive] = useState(0);
  const [notice, setNotice] = useState("");
  const gallery = useRef<HTMLDivElement>(null);
  const prices = [...product.product_prices].sort((a, b) => a.currency_code === b.currency_code ? 0 : a.currency_code === "MDL" ? -1 : b.currency_code === "MDL" ? 1 : a.currency_code.localeCompare(b.currency_code));
  function show(index: number) {
    const node = gallery.current;
    if (!node) return;
    node.scrollTo({ left: index * node.clientWidth, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }
  return <main className="flex-1 bg-muted px-4 py-5 [font-family:Arial,Helvetica,sans-serif] sm:p-8">
    <div className="mx-auto max-w-3xl space-y-5">
      <section aria-label="Фотографии товара" className="min-w-0 space-y-3">
        <div className="relative overflow-hidden rounded-[2rem] border border-border/60 bg-card">
          <div ref={gallery} onScroll={(event) => { const node = event.currentTarget; if (node.clientWidth) setActive(Math.round(node.scrollLeft / node.clientWidth)); }} className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none]" tabIndex={0} aria-label="Галерея — листайте фотографии">
            {product.images.length ? product.images.map((src, index) => <div key={`${src}-${index}`} className="relative aspect-square w-full shrink-0 snap-center sm:aspect-[4/3]"><Image src={src} alt={`${product.name} — фото ${index + 1}`} fill unoptimized loading={index === 0 ? "eager" : "lazy"} sizes="(max-width: 768px) 100vw, 768px" className="object-contain p-3 sm:p-6" /></div>) : <div className="flex aspect-square w-full items-center justify-center text-muted-foreground"><IoImageOutline className="size-16" aria-label="Нет фотографии" /></div>}
          </div>
          {product.images.length > 1 && <>
            <button type="button" aria-label="Предыдущее фото" disabled={active === 0} onClick={() => show(active - 1)} className={`${iconButton} absolute top-1/2 left-2 -translate-y-1/2 bg-card/85 backdrop-blur`}><IoChevronBack /></button>
            <button type="button" aria-label="Следующее фото" disabled={active >= product.images.length - 1} onClick={() => show(active + 1)} className={`${iconButton} absolute top-1/2 right-2 -translate-y-1/2 bg-card/85 backdrop-blur`}><IoChevronForward /></button>
            <span className="pointer-events-none absolute right-4 bottom-4 rounded-full bg-card/85 px-3 py-1 text-xs font-medium backdrop-blur">{active + 1} / {product.images.length}</span>
          </>}
        </div>
        {product.images.length > 1 && <div className="flex gap-2 overflow-x-auto p-1 [scrollbar-width:thin]">{product.images.map((src, index) => <button type="button" key={`${src}-${index}`} onClick={() => show(index)} aria-label={`Показать фото ${index + 1}`} aria-pressed={active === index} className="relative size-16 shrink-0 overflow-hidden rounded-2xl border border-border bg-card aria-pressed:ring-2 aria-pressed:ring-primary aria-pressed:ring-offset-2 aria-pressed:ring-offset-background"><Image src={src} alt="" fill unoptimized loading="lazy" sizes="64px" className="object-cover" /></button>)}</div>}
      </section>
      <div className="flex items-start justify-between gap-4">
        <h1 className="min-w-0 break-words text-2xl font-bold tracking-tight sm:text-3xl">{product.name}</h1>
        <button type="button" aria-label={isSaved ? "Убрать из сохранённых" : "Сохранить товар"} aria-pressed={isSaved} onClick={() => setNotice(saved.update(product, !isSaved) ? "" : "Не удалось сохранить товар в браузере.")} className={`${iconButton} aria-pressed:text-rose-500`}>{isSaved ? <IoHeart className="size-6" /> : <IoHeartOutline className="size-6" />}</button>
      </div>
      <div className="flex flex-wrap gap-x-6 gap-y-3">{prices.map((price) => <div key={price.currency_code}><p className="text-2xl font-bold">{amount(price.sale_price ?? price.price)} <span className="text-sm font-semibold">{price.currency_code}</span></p>{price.sale_price !== null && <del className="text-sm text-muted-foreground">{amount(price.price)} {price.currency_code}</del>}</div>)}{!prices.length && <p className="text-muted-foreground">Цена уточняется</p>}</div>
      <section className="space-y-3 border-t border-border/70 pt-5"><h2 className="text-base font-bold">Описание</h2><p className="whitespace-pre-wrap break-words text-sm leading-7 text-muted-foreground">{product.description || "Продавец пока не добавил описание."}</p></section>
      <div className="space-y-3 border-t border-border/70 pt-5">
        <p className="text-sm text-muted-foreground">Осталось: <span className="font-semibold text-foreground">{product.stock_quantity} шт.</span></p>
        <div className="flex flex-wrap items-center gap-3">
          <div role="group" aria-label="Количество товара" className="flex items-center gap-1 rounded-full border border-border bg-card p-1">
            <button type="button" aria-label="Уменьшить количество" disabled={quantity <= 1} onClick={() => { setDraftQuantity(quantity - 1); setNotice(""); }} className={iconButton}><IoRemove className="size-5" /></button>
            <output aria-label="Выбранное количество" aria-live="polite" className="min-w-8 px-1 text-center font-bold tabular-nums">{quantity}</output>
            <button type="button" aria-label="Увеличить количество" disabled={quantity >= product.stock_quantity} onClick={() => { setDraftQuantity(quantity + 1); setNotice(""); }} className={iconButton}><IoAdd className="size-5" /></button>
          </div>
          {quantitySaved ? <Link href="/cart" className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-primary px-5 py-3 font-bold text-primary-foreground"><IoCheckmarkOutline className="size-5" />В корзине · {quantity}</Link> : <button type="button" disabled={!prices.length || quantity === 0} onClick={() => {
            const success = cart.update(product, true, quantity);
            setNotice(success ? `В корзине: ${quantity} шт.` : "Не удалось сохранить корзину в браузере.");
            if (success) setDraftQuantity(null);
          }} className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-primary px-5 py-3 font-bold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-40"><IoCartOutline className="size-5 shrink-0" />{cartItem ? "Обновить корзину" : "В корзину"}</button>}
        </div>
      </div>
      {notice && <p role="status" className="text-sm text-muted-foreground">{notice}</p>}
    </div>
  </main>;
}
