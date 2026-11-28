import "server-only";

import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, verifySession } from "./session";
import { getSessionUser } from "./users";

// React cache deduplicates reads within a render, not between users/requests.
export const requireAdmin = cache(async () => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const userId = token ? await verifySession(token) : null;
  if (!userId) redirect("/");

  const user = await getSessionUser(userId);
  if (!user || user.is_blocked || user.role !== "admin") redirect("/");

  return user;
});
