import type { ProductPrice } from "@/lib/products";
export type CatalogProduct = { id: string; name: string; description?: string; images: string[]; stock_quantity: number; product_prices: Pick<ProductPrice, "currency_code" | "price" | "sale_price">[] };
export type CatalogPage = { products: CatalogProduct[]; nextCursor: string | null };
export const CATALOG_PAGE_SIZE = 10;
