import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { NextRequest } from "next/server";
import { requireProductAdmin, ProductApiError, productError, productReply } from "@/lib/admin/product-api";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  try {
    const adminId = await requireProductAdmin(request);
    const type = request.headers.get("content-type")?.split(";")[0];
    if (!type || !["image/jpeg", "image/png", "image/webp", "image/avif"].includes(type)) throw new ProductApiError("Выберите фото JPG, PNG, WebP или AVIF.", 415);
    const reader = request.body?.getReader();
    if (!reader) throw new ProductApiError("Выберите фотографию.");
    let size = 0;
    const chunks: Uint8Array[] = [];
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 10 * 1024 * 1024) { await reader.cancel(); throw new ProductApiError("Фото должно быть не больше 10 МБ.", 413); }
      chunks.push(value);
    }
    let image: Buffer;
    try {
      const original = sharp(Buffer.concat(chunks), { limitInputPixels: 40000000 });
      const metadata = await original.metadata();
      if (!metadata.format || !["jpeg", "png", "webp", "avif", "heif"].includes(metadata.format)) throw new Error("Invalid format");
      // Re-encode the actual image, orient it correctly and omit EXIF/location metadata.
      image = await original.rotate().resize({ width: 1800, height: 1800, fit: "inside", withoutEnlargement: true }).webp({ quality: 85 }).toBuffer();
    } catch { throw new ProductApiError("Не удалось прочитать фото. Выберите JPG, PNG, WebP или AVIF размером до 40 мегапикселей."); }
    const bucket = createSupabaseAdminClient().storage.from("product-images");
    const path = `${adminId}/${randomUUID()}.webp`;
    const { error } = await bucket.upload(path, image, { contentType: "image/webp", cacheControl: "31536000", upsert: false });
    if (error) throw new ProductApiError("Не удалось загрузить фото. Попробуйте ещё раз.", 503);
    return productReply({ url: bucket.getPublicUrl(path).data.publicUrl }, 201);
  } catch (error) { return productError(error); }
}
