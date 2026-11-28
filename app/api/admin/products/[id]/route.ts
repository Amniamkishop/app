import { NextRequest } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { parseProduct, validId, objectFields } from "@/lib/products";
import { PRODUCT_COLUMNS } from "@/lib/admin/products";
import { adminProductRequest, validateProductInput, databaseError, productReply, productError, ProductApiError } from "@/lib/admin/product-api";

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const body = await adminProductRequest(request);
    const { id } = await context.params;
    if (!validId(id)) throw new ProductApiError("Некорректный ID товара.");
    let patch;
    if (body && typeof body === "object" && Object.hasOwn(body, "is_visible")) {
      const data = validateProductInput((value) => objectFields(value, ["is_visible"]), body);
      if (typeof data.is_visible !== "boolean") throw new ProductApiError("Некорректный статус видимости.");
      patch = { is_visible: data.is_visible };
    } else patch = validateProductInput(parseProduct, body);
    const { data, error } = await createSupabaseAdminClient().from("products")
      .update({ ...patch, updated_at: new Date().toISOString() }).eq("id", id).select(PRODUCT_COLUMNS).maybeSingle();
    databaseError(error);
    if (!data) throw new ProductApiError("Товар не найден.", 404);
    return productReply({ product: data });
  } catch (error) { return productError(error); }
}
