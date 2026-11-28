"use client";

import { useEffect, useState } from "react";

export function useIsAdmin() {
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    let controller: AbortController | undefined;

    const refresh = () => {
      controller?.abort();
      const current = new AbortController();
      controller = current;

      void fetch("/api/auth/me", {
        credentials: "same-origin", cache: "no-store", signal: current.signal,
      }).then(async (response) => {
        const data = response.ok ? await response.json() : null;
        if (!current.signal.aborted) {
          setIsAdmin(data?.user?.role === "admin" && data.user.is_blocked === false);
        }
      }).catch(() => {
        if (!current.signal.aborted) setIsAdmin(false);
      });
    };

    // The first request may precede Telegram login and its session cookie.
    window.addEventListener("telegram-auth-changed", refresh);
    window.addEventListener("focus", refresh);
    refresh();

    return () => {
      controller?.abort();
      window.removeEventListener("telegram-auth-changed", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  return isAdmin;
}
