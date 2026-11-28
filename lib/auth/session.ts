import "server-only";

import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "amniamki_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 7;
const issuer = "amniamkishop";
const audience = "amniamkishop-web";

function sessionKey() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("SESSION_SECRET must contain at least 32 characters");
  return new TextEncoder().encode(secret);
}

export async function createSession(userId: string) {
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuer(issuer)
    .setAudience(audience)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE}s`)
    .sign(sessionKey());
}

export async function verifySession(token: string) {
  const key = sessionKey();
  try {
    const { payload } = await jwtVerify(token, key, { algorithms: ["HS256"], issuer, audience });
    return typeof payload.sub === "string" && /^[0-9a-f-]{36}$/i.test(payload.sub)
      ? payload.sub : null;
  } catch {
    return null;
  }
}
