"use client";

import { useShopSelection } from "@/hooks/use-shop-selection";
import { ProductCard } from "@/components/product-card";

export function SelectedProducts({ kind }: { kind: "cart" | "saved" }) {
  const { products } = useShopSelection(kind);
  return <main className="flex-1 bg-muted px-4 py-6 sm:p-8"><section className="mx-auto w-full max-w-3xl space-y-6">
    <h1 className="text-2xl font-semibold tracking-tight">{kind === "cart" ? "Корзина" : "Сохранённые"}</h1>
    {products.length ? <>
      {kind === "cart" && <p className="text-sm text-muted-foreground">Оформление заказа пока недоступно; цены и наличие требуют подтверждения.</p>}
      <div className="grid grid-cols-2 gap-3 sm:gap-5">{products.map((product) => <ProductCard key={product.id} product={product} wide={products.length === 1} inCartPage={kind === "cart"} />)}</div>
    </> : <p className="rounded-3xl border border-border/60 bg-card p-8 text-center text-muted-foreground">{kind === "cart" ? "Корзина пока пуста. Добавьте понравившийся товар из каталога." : "Сохраняйте понравившиеся товары нажатием на сердечко."}</p>}
  </section></main>;
}
