import { ProductCatalog } from "@/components/product-catalog";

export default function Home() {
  return (
    <main className="flex-1 bg-muted px-4 py-6 sm:p-8">
      <ProductCatalog />
    </main>
  );
}
