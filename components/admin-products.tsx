"use client";

import Image from "next/image";
import { useState, type FormEvent } from "react";
import { IoAddOutline, IoArrowBackOutline, IoImageOutline } from "react-icons/io5";
import { ProductPhotoPicker, type ProductPhoto } from "@/components/product-photo-picker";
import { parseProduct, parsePrice, priceInput, type Product, type ProductPrice } from "@/lib/products";

const input = "mt-2 w-full min-w-0 rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50";
const button = "inline-flex min-h-10 items-center justify-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm font-medium hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50";
const primary = `${button} border-transparent bg-primary text-primary-foreground hover:bg-primary/90`;

async function request(url: string, method: string, body: unknown) {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(url, { method, credentials: "same-origin", signal: controller.signal, headers: { "Content-Type": "application/json", "X-Admin-Update": "1" }, body: JSON.stringify(body) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Не удалось сохранить изменения.");
    return data;
  } catch (error) {
    if (controller.signal.aborted) throw new Error("Сервер не ответил. Обновите страницу и проверьте результат перед повторным сохранением.");
    throw error;
  } finally { window.clearTimeout(timeout); }
}
const message = (error: unknown) => error instanceof Error ? error.message : "Не удалось сохранить изменения.";

function Thumbnail({ src }: { src?: string }) {
  const [failed, setFailed] = useState<string | null>(null);
  return <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-muted text-muted-foreground">{src && src !== failed ? <Image src={src} alt="" width={48} height={48} unoptimized className="size-full object-cover" onError={() => setFailed(src)} /> : <IoImageOutline className="size-6" aria-hidden="true" />}</div>;
}

export function AdminProducts({ initial }: { initial: Product[] }) {
  const [products, setProducts] = useState(initial);
  const [editor, setEditor] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const selected = products.find((product) => product.id === editor);
  function update(product: Product) {
    setProducts((current) => [...current.filter(({ id }) => id !== product.id), product].sort((a, b) => a.sort_order - b.sort_order || Date.parse(b.created_at) - Date.parse(a.created_at) || a.id.localeCompare(b.id)));
    setEditor((current) => current === "new" ? product.id : current);
  }
  async function toggle(product: Product) {
    if (busy) return;
    setBusy(product.id); setError(null);
    try { update((await request(`/api/admin/products/${product.id}`, "PATCH", { is_visible: !product.is_visible })).product); }
    catch (error) { setError(message(error)); }
    finally { setBusy(null); }
  }
  const filtered = products.filter((product) => product.name.toLocaleLowerCase("ru").includes(search.trim().toLocaleLowerCase("ru")));
  const pages = Math.max(1, Math.ceil(filtered.length / 25));
  const currentPage = Math.min(page, pages);

  if (editor) return <ProductEditor key={editor} product={selected} onSave={update} onClose={() => setEditor(null)} />;
  return <section className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-semibold">Товары <span className="text-base font-normal text-muted-foreground">({products.length})</span></h1><button type="button" className={primary} onClick={() => setEditor("new")}><IoAddOutline className="size-5" />Добавить товар</button></div>
    <label className="block max-w-md text-sm font-medium">Поиск по названию<input type="search" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} className={input} placeholder="Название товара" /></label>
    {error && <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
    <div className="overflow-auto rounded-xl border border-border bg-card" tabIndex={0} role="region" aria-label="Таблица товаров">
      <table className="w-full text-left text-sm"><thead className="bg-secondary text-secondary-foreground"><tr>{["Фото", "Название", "Остаток, шт.", "Цены", "Виден", "Порядок", "Действия"].map((label) => <th scope="col" key={label} className="whitespace-nowrap px-4 py-3 font-medium">{label}</th>)}</tr></thead>
        <tbody className="divide-y divide-border">{filtered.slice((currentPage - 1) * 25, currentPage * 25).map((product) => <tr key={product.id} className="hover:bg-muted/40 [&>td]:px-4 [&>td]:py-3">
          <td><Thumbnail src={product.images[0]} /></td><td className="min-w-48 max-w-80 break-words font-medium">{product.name}</td><td className="tabular-nums">{product.stock_quantity}</td>
          <td className="min-w-40 whitespace-nowrap">{product.product_prices.length ? product.product_prices.map((price) => <div key={price.id}>{price.sale_price !== null ? <><s className="mr-2 text-xs text-muted-foreground">{priceInput(price.price)}</s><span className="font-semibold">{priceInput(price.sale_price)}</span></> : priceInput(price.price)} <span className="text-muted-foreground">{price.currency_code}</span></div>) : <span className="text-muted-foreground">Нет цен</span>}</td>
          <td><button type="button" role="switch" aria-checked={product.is_visible} aria-label={`Видимость товара ${product.name}`} disabled={busy !== null} onClick={() => void toggle(product)} className="group flex min-h-11 items-center gap-2 rounded-full focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50"><span className="flex h-6 w-11 shrink-0 items-center rounded-full bg-muted p-0.5 ring-1 ring-border group-aria-checked:bg-primary"><span className="size-5 rounded-full bg-foreground transition-transform group-aria-checked:translate-x-5 group-aria-checked:bg-primary-foreground" /></span><span className="whitespace-nowrap text-xs">{busy === product.id ? "Сохраняем…" : product.is_visible ? "Показан" : "Скрыт"}</span></button></td>
          <td>{product.sort_order}</td><td><button type="button" className={button} onClick={() => setEditor(product.id)}>Редактировать</button></td>
        </tr>)}{filtered.length === 0 && <tr><td colSpan={7} className="p-8 text-center text-muted-foreground">{search ? "Товары не найдены." : "Пока нет товаров. Добавьте первый."}</td></tr>}</tbody>
      </table>
    </div>
    <nav aria-label="Страницы товаров" className="flex flex-wrap items-center justify-between gap-3"><span className="text-sm text-muted-foreground">Страница {currentPage} из {pages} · Найдено: {filtered.length}</span><div className="flex gap-2"><button type="button" className={button} disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>Назад</button><button type="button" className={button} disabled={currentPage === pages} onClick={() => setPage(currentPage + 1)}>Далее</button></div></nav>
  </section>;
}

function ProductEditor({ product, onSave, onClose }: { product?: Product; onSave: (product: Product) => void; onClose: () => void }) {
  const [draft, setDraft] = useState({ name: product?.name ?? "", description: product?.description ?? "", stock_quantity: String(product?.stock_quantity ?? 0), sort_order: String(product?.sort_order ?? 0) });
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);
  const [newPriceKey, setNewPriceKey] = useState(0);
  const [photos, setPhotos] = useState<ProductPhoto[]>(() => (product?.images ?? []).map((url, index) => ({ id: `saved-${index}`, url })));
  const [uploadProgress, setUploadProgress] = useState<string | null>(null);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy) return;
    setBusy(true); setNotice(null);
    try {
      const fields = parseProduct({ ...draft, images: photos.filter((photo) => !photo.file).map((photo) => photo.url), stock_quantity: draft.stock_quantity.trim() ? Number(draft.stock_quantity) : NaN, sort_order: draft.sort_order.trim() ? Number(draft.sort_order) : NaN });
      const images: string[] = [];
      for (const [index, photo] of photos.entries()) {
        if (!photo.file) { images.push(photo.url); continue; }
        setUploadProgress(`Загружаем фото ${index + 1} из ${photos.length}…`);
        const controller = new AbortController();
        const timeout = window.setTimeout(() => controller.abort(), 60000);
        try {
          const response = await fetch("/api/admin/products/images", { method: "POST", credentials: "same-origin", headers: { "X-Admin-Update": "1", "Content-Type": photo.file.type }, body: photo.file, signal: controller.signal });
          const result = await response.json();
          if (!response.ok) throw new Error(result.error || "Не удалось загрузить фотографию.");
          images.push(result.url);
          setPhotos((current) => current.map((item) => item.id === photo.id ? { id: item.id, url: result.url } : item));
        } catch (error) {
          if (controller.signal.aborted) throw new Error("Загрузка фото заняла слишком много времени. Попробуйте ещё раз.");
          throw error;
        } finally { window.clearTimeout(timeout); }
      }
      fields.images = images;
      setUploadProgress(null);
      const result = await request(product ? `/api/admin/products/${product.id}` : "/api/admin/products", product ? "PATCH" : "POST", fields);
      onSave(result.product); setNotice({ text: "Данные товара сохранены." });
    } catch (error) { setNotice({ text: message(error), error: true }); }
    finally { setBusy(false); setUploadProgress(null); }
  }
  function priceSaved(price: ProductPrice, removed = false) {
    if (!product) return;
    onSave({ ...product, product_prices: [...product.product_prices.filter(({ id }) => id !== price.id), ...(removed ? [] : [price])].sort((a, b) => a.currency_code.localeCompare(b.currency_code)) });
  }
  return <section className="mx-auto w-full min-w-0 max-w-2xl space-y-6 [font-family:var(--font-geist-sans,Arial),sans-serif]">
    <div className="flex items-center justify-between gap-3">
      <button type="button" className="inline-flex items-center gap-2 rounded-full py-2 pr-4 text-sm text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50" disabled={busy} onClick={onClose}><IoArrowBackOutline />Товары</button>
      <span className="rounded-full border border-border bg-card px-3 py-1 text-xs text-muted-foreground">{product?.is_visible ? "В каталоге" : "Скрыт от покупателей"}</span>
    </div>
    <form onSubmit={save} className="overflow-hidden rounded-[2rem] border border-border/60 bg-card text-card-foreground shadow-sm">
      <fieldset disabled={busy} className="min-w-0">
        <div className="p-3 sm:p-4"><ProductPhotoPicker photos={photos} onChange={setPhotos} disabled={busy} /></div>
        <div className="space-y-7 px-5 pt-5 pb-6 sm:px-8 sm:pb-8">
          <label className="block"><span className="text-xs font-medium tracking-wide text-muted-foreground">Название товара</span><input aria-label="Название товара" required maxLength={200} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} className="mt-2 w-full rounded-2xl border border-border bg-muted/35 px-4 py-3 text-lg font-semibold tracking-tight outline-none placeholder:text-muted-foreground/60 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 sm:text-xl" placeholder="Как называется товар?" /></label>
          <label className="block"><span className="text-sm font-medium">Описание</span><textarea rows={4} maxLength={10000} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} className="mt-3 w-full resize-y rounded-2xl border border-border/50 bg-muted/35 p-4 text-sm leading-6 outline-none placeholder:text-muted-foreground/65 focus-visible:ring-2 focus-visible:ring-ring" placeholder="Расскажите о товаре: особенности, цвет, вкус, комплектация…" /></label>
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border/60 pt-6">
            <label htmlFor="product-stock"><span className="block text-sm font-medium">Количество</span><span className="mt-1 block text-xs text-muted-foreground">Сколько штук осталось на складе</span></label>
            <div className="flex h-12 items-center rounded-full border border-border bg-muted/35 p-1">
              <button type="button" aria-label="Уменьшить количество" disabled={Number(draft.stock_quantity) <= 0 || busy} onClick={() => setDraft({ ...draft, stock_quantity: String(Math.max(0, Number(draft.stock_quantity) - 1)) })} className="size-10 rounded-full text-xl hover:bg-background focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-30">−</button>
              <input id="product-stock" type="number" min={0} max={2147483647} step={1} required value={draft.stock_quantity} onChange={(e) => setDraft({ ...draft, stock_quantity: e.target.value })} className="w-20 rounded-lg bg-transparent text-center text-base font-semibold tabular-nums outline-none [appearance:textfield] focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none" />
              <button type="button" aria-label="Увеличить количество" disabled={Number(draft.stock_quantity) >= 2147483647 || busy} onClick={() => setDraft({ ...draft, stock_quantity: String(Math.min(2147483647, Number(draft.stock_quantity) + 1)) })} className="size-10 rounded-full text-xl hover:bg-background focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-30">+</button>
            </div>
          </div>
          <details className="text-xs text-muted-foreground"><summary className="w-fit cursor-pointer rounded-md py-1 focus-visible:outline-2 focus-visible:outline-ring">Порядок в каталоге</summary><label className="mt-3 block max-w-48">Меньшее число — выше в списке<input type="number" min={0} max={2147483647} step={1} required value={draft.sort_order} onChange={(e) => setDraft({ ...draft, sort_order: e.target.value })} className={input} /></label></details>
          {notice && <p role={notice.error ? "alert" : "status"} className={`text-sm ${notice.error ? "text-destructive" : "text-muted-foreground"}`}>{notice.text}</p>}
          <button type="submit" className={`${primary} min-h-12 w-full`}>{busy ? uploadProgress || "Сохраняем…" : product ? "Сохранить изменения" : "Создать товар"}</button>
          {!product && <p className="text-center text-xs leading-5 text-muted-foreground">После создания можно добавить цены и показать товар покупателям.</p>}
        </div>
      </fieldset>
    </form>
    {product && <section className="space-y-4 rounded-2xl border border-border bg-card p-5 sm:p-6" aria-labelledby="product-prices-title">
      <h2 id="product-prices-title" className="text-xl font-semibold">Цены</h2><p className="text-sm text-muted-foreground">Каждая валюта сохраняется отдельно. Цены задаются вручную, без конвертации. Пустая скидочная цена отключает скидку.</p>
      {product.product_prices.map((price) => <PriceEditor key={`${price.id}-${price.price}-${price.sale_price}-${price.currency_code}`} productId={product.id} price={price} onSave={priceSaved} locked={busy} onBusyChange={setBusy} />)}
      <h3 className="pt-2 text-sm font-semibold">Добавить валюту</h3><PriceEditor key={`new-${newPriceKey}`} productId={product.id} locked={busy} onBusyChange={setBusy} onSave={(price) => { priceSaved(price); setNewPriceKey((key) => key + 1); }} />
    </section>}
  </section>;
}

function PriceEditor({ productId, price, onSave, locked, onBusyChange }: { productId: string; price?: ProductPrice; onSave: (price: ProductPrice, removed?: boolean) => void; locked: boolean; onBusyChange: (busy: boolean) => void }) {
  const [draft, setDraft] = useState({ currency_code: price?.currency_code ?? "MDL", price: price ? priceInput(price.price) : "", sale_price: priceInput(price?.sale_price ?? null) });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [saved, setSaved] = useState(false);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy || locked) return;
    setBusy(true); onBusyChange(true); setError(null); setSaved(false);
    try {
      const fields = parsePrice(draft);
      const result = await request(`/api/admin/products/${productId}/prices`, price ? "PATCH" : "POST", { ...fields, ...(price ? { id: price.id } : {}) });
      onSave(result.price); setSaved(true);
    } catch (error) { setError(message(error)); }
    finally { setBusy(false); onBusyChange(false); }
  }
  async function remove() {
    if (!price || busy || locked) return;
    setBusy(true); onBusyChange(true); setError(null);
    try { await request(`/api/admin/products/${productId}/prices`, "DELETE", { id: price.id }); onSave(price, true); }
    catch (error) { setError(message(error)); }
    finally { setBusy(false); onBusyChange(false); }
  }
  return <form onSubmit={save} className="rounded-xl border border-border bg-background/50 p-4">
    <fieldset disabled={busy || locked} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="text-sm">Валюта<input required maxLength={16} value={draft.currency_code} onChange={(e) => setDraft({ ...draft, currency_code: e.target.value.toUpperCase() })} className={`${input} uppercase`} placeholder="MDL / USD / EUR / USDT" /></label>
        <label className="text-sm">Цена<input required inputMode="decimal" value={draft.price} onChange={(e) => setDraft({ ...draft, price: e.target.value })} className={input} placeholder="0.00" /></label>
        <label className="text-sm">Цена со скидкой<input inputMode="decimal" value={draft.sale_price} onChange={(e) => setDraft({ ...draft, sale_price: e.target.value })} className={input} placeholder="Без скидки" /></label>
      </div>
      <div className="flex flex-wrap items-center gap-2"><button type="submit" className={button}>{busy ? "Сохраняем…" : price ? "Сохранить цену" : "Добавить цену"}</button>{price && <button type="button" className={`${button} text-destructive`} onClick={() => setConfirmRemove(!confirmRemove)}>Убрать валюту</button>}{saved && <span role="status" className="text-xs text-muted-foreground">Сохранено</span>}</div>
      {confirmRemove && <div className="flex flex-wrap items-center gap-2 text-sm"><span>Убрать цену в {price?.currency_code}?</span><button type="button" className={button} onClick={() => void remove()}>Да, убрать</button><button type="button" className={button} onClick={() => setConfirmRemove(false)}>Отмена</button></div>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </fieldset>
  </form>;
}
