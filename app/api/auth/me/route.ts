import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/auth/session";
import { getSessionUser } from "@/lib/auth/users";

export async function GET(request: NextRequest) {
  const headers = { "Cache-Control": "no-store" };
  try {
    const token = request.cookies.get(SESSION_COOKIE)?.value;
    const id = token ? await verifySession(token) : null;
    // Always read current role/block state from the database.
    const user = id ? await getSessionUser(id) : null;
    return NextResponse.json({ user }, { status: user ? 200 : 401, headers });
  } catch {
    return NextResponse.json({ error: "AUTH_UNAVAILABLE" }, { status: 503, headers });
  }
}
