import { NextRequest, NextResponse } from "next/server";
import { verifyTelegramInitData } from "@/lib/auth/telegram";
import { createSession, SESSION_COOKIE, SESSION_MAX_AGE } from "@/lib/auth/session";
import { saveTelegramUser } from "@/lib/auth/users";

function failure(error: string, status: number) {
  return NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  // Custom header + JSON prohibit cross-origin form-based login CSRF.
  if (request.headers.get("X-Telegram-Auth") !== "1" ||
      !request.headers.get("content-type")?.startsWith("application/json")) {
    return failure("INVALID_REQUEST", 400);
  }
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  if (!botToken || !process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) {
    return failure("AUTH_NOT_CONFIGURED", 503);
  }

  let raw: unknown;
  try {
    // Bound the request before parsing or signature verification.
    const reader = request.body?.getReader();
    if (!reader) return failure("INVALID_REQUEST", 400);
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 32_768) { await reader.cancel(); return failure("REQUEST_TOO_LARGE", 413); }
      chunks.push(value);
    }
    raw = JSON.parse(Buffer.concat(chunks).toString("utf8"))?.initData;
  } catch {
    return failure("INVALID_REQUEST", 400);
  }
  if (typeof raw !== "string") return failure("INVALID_REQUEST", 400);

  let telegramUser;
  try {
    telegramUser = verifyTelegramInitData(raw, botToken);
  } catch {
    return failure("INVALID_TELEGRAM_DATA", 401);
  }

  try {
    const user = await saveTelegramUser(telegramUser);
    if (user.is_blocked) {
      const response = failure("USER_BLOCKED", 403);
      response.cookies.set(SESSION_COOKIE, "", { path: "/", maxAge: 0 });
      return response;
    }
    const token = await createSession(user.id);
    const secure = request.nextUrl.protocol === "https:" || request.headers.get("x-forwarded-proto") === "https";
    const response = NextResponse.json({ user }, { headers: { "Cache-Control": "no-store" } });
    response.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true, secure, path: "/", maxAge: SESSION_MAX_AGE,
      // Telegram Web embeds Mini Apps: partition the HTTPS cookie per top-level site.
      sameSite: secure ? "none" : "lax", partitioned: secure,
    });
    return response;
  } catch {
    // Do not log raw initData, credentials, or personal data.
    return failure("AUTH_SAVE_FAILED", 500);
  }
}
