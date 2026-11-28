/* eslint-disable @typescript-eslint/no-require-imports -- Uses the test-only CommonJS TypeScript loader. */
require("./register-ts.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");
const { createHmac, randomUUID } = require("node:crypto");
const { NextRequest } = require("next/server");
const { verifyTelegramInitData } = require("../lib/auth/telegram.ts");
const { createSession, verifySession, SESSION_COOKIE } = require("../lib/auth/session.ts");
const botToken = "12345:test-only-token";
process.env.TELEGRAM_BOT_TOKEN = botToken;
process.env.SESSION_SECRET = "test-only-session-secret-at-least-32-characters";

function signed(user = { id: 123, first_name: "Test" }, age = 0) {
  const params = new URLSearchParams({
    auth_date: String(Math.floor(Date.now() / 1000) - age),
    signature: "test", user: JSON.stringify(user),
  });
  params.sort();
  const secret = createHmac("sha256", "WebAppData").update(botToken).digest();
  params.set("hash", createHmac("sha256", secret).update(
    [...params].map(([key, value]) => `${key}=${value}`).join("\n"),
  ).digest("hex"));
  return params.toString();
}

test("verified Telegram data; reject tampering, duplicates, age and invalid users", () => {
  const raw = signed();
  assert.equal(verifyTelegramInitData(raw, botToken).id, 123);
  assert.throws(() => verifyTelegramInitData(raw.replace("Test", "Admin"), botToken));
  assert.throws(() => verifyTelegramInitData(raw, "different-token"));
  assert.throws(() => verifyTelegramInitData(raw + "&auth_date=1", botToken));
  assert.throws(() => verifyTelegramInitData(signed(undefined, 3601), botToken));
  assert.throws(() => verifyTelegramInitData(signed(undefined, -60), botToken));
  assert.throws(() => verifyTelegramInitData(signed({ id: 0, first_name: "Mock" }), botToken));
  assert.throws(() => verifyTelegramInitData(signed({ id: 123, first_name: "Bot", is_bot: true }), botToken));
});

test("session signature and expiration are enforced", async () => {
  const id = randomUUID();
  const token = await createSession(id);
  assert.equal(await verifySession(token), id);
  const parts = token.split(".");
  parts[1] = Buffer.from(JSON.stringify({ sub: randomUUID() })).toString("base64url");
  assert.equal(await verifySession(parts.join(".")), null);
  const { SignJWT } = require("jose");
  const expired = await new SignJWT({}).setProtectedHeader({ alg: "HS256" }).setSubject(id)
    .setIssuer("amniamkishop").setAudience("amniamkishop-web").setExpirationTime(1)
    .sign(new TextEncoder().encode(process.env.SESSION_SECRET));
  assert.equal(await verifySession(expired), null);
});

test("auth routes: verified writes only, cookie, repeat login, role and block preserved", async () => {
  const rows = new Map();
  let writes = 0;
  const supabase = require("../lib/supabase/server.ts");
  supabase.createSupabaseAdminClient = () => ({ from: () => ({
    upsert(profile) {
      writes++;
      assert.equal(Object.hasOwn(profile, "role"), false);
      assert.equal(Object.hasOwn(profile, "is_blocked"), false);
      assert.equal(Object.hasOwn(profile, "id"), false);
      const current = rows.get(profile.telegram_id) ?? { id: randomUUID(), role: "user", is_blocked: false };
      const row = { ...current, ...profile };
      rows.set(profile.telegram_id, row);
      return { select: () => ({ single: async () => ({ data: row, error: null }) }) };
    },
    select() {
      const filters = {};
      return { eq(key, value) { filters[key] = value; return this; }, async maybeSingle() {
        return { data: [...rows.values()].find(row => Object.entries(filters).every(([k, v]) => row[k] === v)) ?? null, error: null };
      } };
    },
  }) });
  const { POST } = require("../app/api/auth/telegram/route.ts");
  const { GET } = require("../app/api/auth/me/route.ts");
  const request = (initData, extra = {}) => new NextRequest("https://shop.example/api/auth/telegram", {
    method: "POST", headers: { "Content-Type": "application/json", "X-Telegram-Auth": "1" },
    body: JSON.stringify({ initData, ...extra }),
  });
  assert.equal((await POST(request("fake"))).status, 401);
  assert.equal(writes, 0);
  const noHeader = new NextRequest("https://shop.example/api/auth/telegram", { method: "POST", body: "{}" });
  assert.equal((await POST(noHeader)).status, 400);
  const oversized = request("x".repeat(40_000));
  assert.equal((await POST(oversized)).status, 413);
  const first = await POST(request(signed(), { role: "admin", is_blocked: false }));
  assert.equal(first.status, 200);
  const user = (await first.json()).user;
  assert.equal(user.role, "user");
  const cookie = first.headers.get("set-cookie");
  assert.match(cookie, /HttpOnly/i); assert.match(cookie, /Secure/i);
  assert.match(cookie, /SameSite=none/i); assert.match(cookie, /Partitioned/i);
  const token = first.cookies.get(SESSION_COOKIE).value;
  const meRequest = () => new NextRequest("https://shop.example/api/auth/me", { headers: { cookie: `${SESSION_COOKIE}=${token}` } });
  assert.equal((await GET(meRequest())).status, 200);
  rows.get(123).role = "admin";
  const second = await POST(request(signed({ id: 123, first_name: "Updated" })));
  const updated = (await second.json()).user;
  assert.equal(updated.id, user.id); assert.equal(updated.role, "admin");
  assert.equal(updated.first_name, "Updated"); assert.equal(rows.size, 1);
  rows.get(123).is_blocked = true;
  assert.equal((await POST(request(signed()))).status, 403);
  assert.equal(rows.get(123).is_blocked, true);
  assert.equal((await GET(meRequest())).status, 401);
});
