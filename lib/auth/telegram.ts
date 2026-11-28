import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { parseInitDataQuery } from "@tma.js/sdk";

export const INIT_DATA_MAX_AGE = 3600;

export function verifyTelegramInitData(raw: string, botToken: string, now = Date.now()) {
  if (!raw || raw.length > 16_384) throw new Error("Invalid init data");
  const params = new URLSearchParams(raw);
  if (new Set(params.keys()).size !== [...params.keys()].length) {
    throw new Error("Duplicate init data fields");
  }
  const hash = params.get("hash");
  if (!hash || !/^[a-f0-9]{64}$/i.test(hash)) throw new Error("Invalid hash");
  params.delete("hash");
  params.sort();
  const dataCheckString = [...params].map(([key, value]) => `${key}=${value}`).join("\n");
  const secret = createHmac("sha256", "WebAppData").update(botToken).digest();
  const expected = createHmac("sha256", secret).update(dataCheckString).digest();
  if (!timingSafeEqual(expected, Buffer.from(hash, "hex"))) throw new Error("Invalid signature");

  const authDate = Number(params.get("auth_date"));
  const nowSeconds = Math.floor(now / 1000);
  if (!Number.isSafeInteger(authDate) || authDate <= 0 ||
      authDate > nowSeconds + 30 || nowSeconds - authDate > INIT_DATA_MAX_AGE) {
    throw new Error("Expired init data");
  }

  const data = parseInitDataQuery(raw);
  const user = data.user;
  if (!user || !Number.isSafeInteger(user.id) || user.id <= 0 || user.is_bot || !user.first_name.trim()) {
    throw new Error("Missing Telegram user");
  }
  return user;
}
