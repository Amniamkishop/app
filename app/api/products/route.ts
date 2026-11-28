import { getCatalogPage, InvalidCatalogCursor } from "@/lib/catalog-server";
export async function GET(request: Request) {
  try {
    return Response.json(await getCatalogPage(new URL(request.url).searchParams.get("cursor")), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return Response.json({ error: error instanceof InvalidCatalogCursor ? error.message : "Не удалось загрузить товары. Попробуйте ещё раз." },
      { status: error instanceof InvalidCatalogCursor ? 400 : 503, headers: { "Cache-Control": "no-store" } });
  }
}
