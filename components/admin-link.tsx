"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

export function AdminLink() {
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

  if (!isAdmin) return null;

  return (
    <Link href="/admin" prefetch={false} className="mt-6 inline-flex items-center justify-center rounded-lg bg-white px-5 py-3 text-sm font-semibold text-black transition-colors hover:bg-zinc-200 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
      Перейти в админку
    </Link>
  );
}
