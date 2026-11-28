import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { validId } from "@/lib/products";
import { CATALOG_PAGE_SIZE, type CatalogPage, type CatalogProduct } from "@/lib/catalog";

type Cursor = { id: string; sort_order: number; created_at: string };
export async function getCatalogProduct(id: string): Promise<CatalogProduct | null> {
  if (!validId(id)) return null;
  const { data, error } = await createSupabaseAdminClient().from("products")
    .select("id,name,description,images,stock_quantity,product_prices(currency_code,price,sale_price)")
    .eq("id", id).eq("is_visible", true).gt("stock_quantity", 0).maybeSingle();
  if (error) throw new Error("Could not load product");
  return data as CatalogProduct | null;
}

export class InvalidCatalogCursor extends Error {}
export function parseCatalogCursor(raw: string | null): Cursor | null {
  if (raw === null) return null;
  try {
    if (!raw || raw.length > 512 || !/^[A-Za-z0-9_-]+$/.test(raw)) throw new Error();
    const value = JSON.parse(Buffer.from(raw, "base64url").toString("utf8"));
    if (!value || !validId(value.id) || !Number.isInteger(value.sort_order) || value.sort_order < 0 || value.sort_order > 2147483647 ||
      typeof value.created_at !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$/.test(value.created_at) || !Number.isFinite(Date.parse(value.created_at))) throw new Error();
    return { id: value.id, sort_order: value.sort_order, created_at: value.created_at };
  } catch { throw new InvalidCatalogCursor("Некорректный курсор каталога."); }
}
export async function getCatalogPage(raw: string | null): Promise<CatalogPage> {
  const cursor = parseCatalogCursor(raw);
  // Public endpoint using a privileged client: always exclude hidden products.
  let query = createSupabaseAdminClient().from("products")
    .select("id,name,description,images,stock_quantity,sort_order,created_at,product_prices(currency_code,price,sale_price)")
    .eq("is_visible", true)
    .gt("stock_quantity", 0)
    .order("sort_order").order("created_at", { ascending: false }).order("id")
    .limit(CATALOG_PAGE_SIZE + 1);
  if (cursor) query = query.or(`sort_order.gt.${cursor.sort_order},and(sort_order.eq.${cursor.sort_order},created_at.lt.${cursor.created_at}),and(sort_order.eq.${cursor.sort_order},created_at.eq.${cursor.created_at},id.gt.${cursor.id})`);
  const { data, error } = await query;
  if (error || !data) throw new Error("Could not load catalog");
  const rows = data as (CatalogProduct & Cursor)[];
  const page = rows.slice(0, CATALOG_PAGE_SIZE);
  const last = page.at(-1);
  return {
    products: page.map(({ id, name, description, images, stock_quantity, product_prices }) => ({ id, name, description: description?.slice(0, 240), images: images.slice(0, 1), stock_quantity, product_prices })),
    nextCursor: rows.length > CATALOG_PAGE_SIZE && last ? Buffer.from(JSON.stringify({ id: last.id, sort_order: last.sort_order, created_at: last.created_at })).toString("base64url") : null,
  };
}
