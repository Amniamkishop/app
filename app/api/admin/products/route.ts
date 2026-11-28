import { NextRequest } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { parseProduct } from "@/lib/products";
import { PRODUCT_COLUMNS } from "@/lib/admin/products";
import { adminProductRequest, validateProductInput, databaseError, productReply, productError } from "@/lib/admin/product-api";

export async function POST(request: NextRequest) {
  try {
    const product = validateProductInput(parseProduct, await adminProductRequest(request));
    const { data, error } = await createSupabaseAdminClient().from("products")
      .insert({ ...product, is_visible: false }).select(PRODUCT_COLUMNS).single();
    databaseError(error);
    return productReply({ product: data }, 201);
  } catch (error) { return productError(error); }
}
