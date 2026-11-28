import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getCatalogProduct } from "@/lib/catalog-server";
import { ProductDetails } from "@/components/product-details";

export default function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  return <Suspense fallback={<p role="status" className="p-8 text-center text-muted-foreground">Загружаем товар…</p>}><ProductContent params={params} /></Suspense>;
}
async function ProductContent({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const product = await getCatalogProduct(id);
  if (!product) notFound();
  return <ProductDetails key={product.id} product={product} />;
}
