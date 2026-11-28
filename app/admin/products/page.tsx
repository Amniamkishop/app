import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth/admin";
import { getAdminProducts } from "@/lib/admin/products";
import { AdminProducts } from "@/components/admin-products";

export default function ProductsPage() {
  return <Suspense fallback={<p role="status" className="p-6 text-muted-foreground">Загружаем товары…</p>}><ProductsContent /></Suspense>;
}
async function ProductsContent() {
  await requireAdmin();
  let products;
  try { products = await getAdminProducts(); }
  catch { return <p role="alert" className="rounded-2xl border border-border bg-card p-6">Не удалось загрузить товары. Обновите страницу и попробуйте ещё раз.</p>; }
  return <AdminProducts initial={products} />;
}
