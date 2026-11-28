"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { IoAdd, IoRemove, IoTrashOutline, IoCartOutline, IoImageOutline } from "react-icons/io5";
import { CheckoutForm } from "@/components/checkout-form";
import { useShopSelection } from "@/hooks/use-shop-selection";
import { cartPrices, cartTotals, formatCartMoney, moneyUnits, selectedCartPrice } from "@/lib/cart-totals";

const control = "flex size-10 shrink-0 items-center justify-center rounded-full text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-30";

export function Cart() {
  const { products, update, completeOrder, refreshOrder } = useShopSelection("cart");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { totals, count, unpriced } = cartTotals(products);
  function result(success: boolean) { setError(success ? "" : "Не удалось сохранить изменения в браузере. Попробуйте ещё раз."); }

  return <main className="flex-1 bg-muted px-4 py-6 [font-family:Arial,Helvetica,sans-serif] sm:p-8">
    <section className="mx-auto w-full max-w-3xl space-y-5">
      <header className="flex items-baseline justify-between gap-3"><h1 className="text-2xl font-bold tracking-tight">Корзина</h1><span className="text-sm text-muted-foreground">{count} шт.</span></header>
      {error && <p role="alert" className="rounded-2xl bg-destructive/10 p-4 text-sm text-destructive">{error}</p>}
      {products.length ? <>
        <fieldset disabled={busy} className="min-w-0"><ul className="space-y-3">{products.map((product) => {
          const quantity = product.quantity ?? 1;
          const prices = cartPrices(product);
          const price = selectedCartPrice(product);
          const units = price ? moneyUnits(price.sale_price ?? price.price) : null;
          const original = price?.sale_price != null ? moneyUnits(price.price) : null;
          return <li key={product.id} className="rounded-3xl border border-border/60 bg-card p-3 shadow-sm sm:p-5">
            <div className="flex items-start gap-3 sm:gap-4">
              <Link href={`/products/${product.id}`} prefetch={false} aria-label={`Открыть ${product.name}`} className="relative size-20 shrink-0 overflow-hidden rounded-2xl bg-muted sm:size-28">
                {product.images[0] ? <Image src={product.images[0]} alt={product.name} fill unoptimized sizes="112px" className="object-cover" /> : <span className="flex h-full items-center justify-center text-muted-foreground"><IoImageOutline className="size-8" /></span>}
              </Link>
              <div className="min-w-0 flex-1 space-y-2">
                <Link href={`/products/${product.id}`} prefetch={false} className="block break-words text-sm font-bold leading-snug hover:underline sm:text-base">{product.name}</Link>
                <p className="text-xs text-muted-foreground">{quantity > 0 ? `Доступно: ${product.stock_quantity} шт.` : "Товар недоступен"}</p>
                {units !== null && price ? <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1"><span className="text-sm font-semibold">{formatCartMoney(units)} {price.currency_code} / шт.</span>{original !== null && <del className="text-xs text-muted-foreground">{formatCartMoney(original)} {price.currency_code}</del>}</div> : <p className="text-sm text-muted-foreground">Цена уточняется</p>}
              </div>
              <button type="button" aria-label={`Удалить ${product.name} из корзины`} onClick={() => result(update(product, false))} className={`${control} text-muted-foreground hover:bg-destructive/10 hover:text-destructive`}><IoTrashOutline className="size-5" /></button>
            </div>
            {prices.length > 1 && <label className="mt-3 flex items-center justify-end gap-2 text-xs text-muted-foreground">Валюта<select aria-label={`Валюта для ${product.name}`} value={price?.currency_code} disabled={quantity === 0} onChange={(event) => result(update(product, true, quantity, event.target.value))} className="min-h-10 rounded-xl border border-border bg-background px-3 text-sm font-medium text-foreground focus-visible:outline-2 focus-visible:outline-ring">{prices.map((item) => <option key={item.currency_code} value={item.currency_code}>{item.currency_code}</option>)}</select></label>}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-3">
              <div role="group" aria-label={`Количество: ${product.name}`} className="flex items-center gap-1 rounded-full border border-border bg-background p-1">
                <button type="button" aria-label={`Уменьшить количество ${product.name}`} disabled={quantity <= 1} onClick={() => result(update(product, true, quantity - 1))} className={control}><IoRemove className="size-5" /></button>
                <output aria-live="polite" className="min-w-7 text-center font-bold tabular-nums">{quantity}</output>
                <button type="button" aria-label={`Увеличить количество ${product.name}`} disabled={quantity >= product.stock_quantity} onClick={() => result(update(product, true, quantity + 1))} className={control}><IoAdd className="size-5" /></button>
              </div>
              {units !== null && price && <p className="text-lg font-bold tabular-nums">{formatCartMoney(units * BigInt(quantity))} <span className="text-sm">{price.currency_code}</span></p>}
            </div>
          </li>;
        })}</ul></fieldset>
        <section aria-label="Итого по корзине" className="space-y-4 rounded-3xl border border-border/60 bg-card p-5 sm:p-6">
          <div className="flex justify-between gap-3"><h2 className="text-lg font-bold">Итого</h2><span className="text-sm text-muted-foreground">{products.length} поз. · {count} шт.</span></div>
          <div aria-live="polite" aria-atomic="true" className="space-y-2">{totals.map(([currency, total]) => <p key={currency} className="flex items-baseline justify-between gap-3"><span className="text-sm text-muted-foreground">{currency}</span><span className="text-2xl font-bold tabular-nums">{formatCartMoney(total)} <span className="text-sm">{currency}</span></span></p>)}</div>
          {unpriced > 0 && <p className="text-sm text-muted-foreground">Без цены: {unpriced} поз. Они не включены в итог.</p>}
          {totals.length > 1 && <p className="text-xs text-muted-foreground">Суммы рассчитаны отдельно по валютам, без конвертации.</p>}
          <CheckoutForm products={products} busy={busy} setBusy={setBusy} onComplete={completeOrder} onRefresh={refreshOrder} />
        </section>
      </> : <div className="flex flex-col items-center gap-4 rounded-3xl border border-border/60 bg-card px-6 py-12 text-center"><IoCartOutline className="size-12 text-muted-foreground" /><h2 className="text-lg font-semibold">Корзина пока пуста</h2><p className="text-sm text-muted-foreground">Добавьте понравившиеся товары из каталога.</p><Link href="/" className="rounded-full bg-primary px-6 py-3 text-sm font-bold text-primary-foreground">Перейти в каталог</Link></div>}
    </section>
  </main>;
}
