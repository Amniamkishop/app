import { NextRequest } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { parsePrice, validId, objectFields } from "@/lib/products";
import { adminProductRequest, validateProductInput, databaseError, productReply, productError, ProductApiError } from "@/lib/admin/product-api";

type Context = { params: Promise<{ id: string }> };
async function change(request: NextRequest, context: Context, method: "POST" | "PATCH" | "DELETE") {
  try {
    const raw = await adminProductRequest(request);
    const { id } = await context.params;
    if (!validId(id)) throw new ProductApiError("Некорректный ID товара.");
    const client = createSupabaseAdminClient();
    const columns = "id,product_id,currency_code,price,sale_price";
    if (method === "POST") {
      const price = validateProductInput(parsePrice, raw);
      const { data, error } = await client.from("product_prices").insert({ ...price, product_id: id }).select(columns).single();
      databaseError(error);
      return productReply({ price: data }, 201);
    }
    const body = validateProductInput((value) => objectFields(value, method === "DELETE" ? ["id"] : ["id", "currency_code", "price", "sale_price"]), raw);
    if (!validId(body.id)) throw new ProductApiError("Некорректный ID цены.");
    let query;
    if (method === "DELETE") query = client.from("product_prices").delete();
    else {
      const { id: priceId, ...fields } = body;
      void priceId;
      query = client.from("product_prices").update(validateProductInput(parsePrice, fields));
    }
    const { data, error } = await query.eq("id", body.id).eq("product_id", id).select(columns).maybeSingle();
    databaseError(error);
    if (!data) throw new ProductApiError("Цена не найдена у этого товара.", 404);
    return productReply({ price: data });
  } catch (error) { return productError(error); }
}
export const POST = (request: NextRequest, context: Context) => change(request, context, "POST");
export const PATCH = (request: NextRequest, context: Context) => change(request, context, "PATCH");
export const DELETE = (request: NextRequest, context: Context) => change(request, context, "DELETE");
