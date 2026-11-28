"use client";

import { useMemo, useSyncExternalStore } from "react";
import { parseInitDataQuery, initData, isTMA, type InitDataType } from "@tma.js/sdk";
import { telegramUserMock } from "@/lib/telegram-user-mock";

const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;
const devInitData = new URLSearchParams({
  user: JSON.stringify(telegramUserMock),
  auth_date: "0",
  hash: "mock",
  signature: "mock",
}).toString();

export function useTelegramUser() {
  // Next.js also renders client components on the server, unlike Vite.
  const isClient = useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);

  const parsedInitData = useMemo<InitDataType | undefined>(() => {
    if (!isClient) return undefined;

    if (isTMA()) {
      initData.restore();
      const rawInitData = initData.raw();
      return rawInitData ? parseInitDataQuery(rawInitData) : undefined;
    }

    return parseInitDataQuery(devInitData);
  }, [isClient]);

  const userFullName = useMemo(() => {
    const user = parsedInitData?.user;
    if (!user) return { name: "Unknown", fallback: "UN" };

    const first = Array.from(user.first_name);
    const last = Array.from(user.last_name ?? "");
    return {
      name: `${user.first_name} ${user.last_name ?? ""}`.trim(),
      fallback: `${first[0] ?? ""}${last[0] ?? first.at(-1) ?? ""}`.toUpperCase(),
    };
  }, [parsedInitData]);

  return { initData, parsedInitData, user: parsedInitData?.user, userFullName };
}
