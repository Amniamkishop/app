import "server-only";
import { requireAdmin } from "@/lib/auth/admin";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import type { Product } from "@/lib/products";

export const PRODUCT_COLUMNS = "id,name,description,images,stock_quantity,is_visible,sort_order,created_at,updated_at,product_prices(id,product_id,currency_code,price,sale_price)";

export async function getAdminProducts(): Promise<Product[]> {
  await requireAdmin();
  const client = createSupabaseAdminClient();
  const products: Product[] = [];
  for (;;) {
    const { data, error, count } = await client.from("products").select(PRODUCT_COLUMNS, { count: "exact" })
      .order("sort_order").order("created_at", { ascending: false }).order("id").range(products.length, products.length + 499);
    if (error || !data || count === null) throw new Error("Could not load products");
    products.push(...data as Product[]);
    if (!data.length || products.length >= count) return products;
  }
}
