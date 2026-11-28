"use client";

import { useEffect, useState } from "react";
import { initData, isTMA } from "@tma.js/sdk";

export function TelegramAuth() {
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let disposed = false;
    const timeout = window.setTimeout(() => controller.abort(), 15_000);

    void Promise.resolve().then(async () => {
      if (disposed || !isTMA()) return;
      initData.restore();
      const raw = initData.raw();
      if (!raw) throw new Error("Закройте миниапку и откройте её заново через бота.");
      const response = await fetch("/api/auth/telegram", {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-Telegram-Auth": "1" },
        body: JSON.stringify({ initData: raw }),
        signal: controller.signal,
      });
      if (!response.ok) {
        throw new Error(response.status === 403 ? "Доступ к аккаунту заблокирован."
          : response.status === 401 ? "Не удалось подтвердить вход. Закройте миниапку и откройте её заново."
          : "Не удалось сохранить вход. Попробуйте ещё раз.");
      }
      if (!disposed) {
        setError(null);
        window.dispatchEvent(new Event("telegram-auth-changed"));
      }
    }).catch((reason: unknown) => {
      if (!disposed) window.dispatchEvent(new Event("telegram-auth-changed"));
      if (!disposed) setError(controller.signal.aborted ? "Сервер не ответил. Попробуйте ещё раз."
        : reason instanceof Error ? reason.message : "Не удалось выполнить вход.");
    }).finally(() => window.clearTimeout(timeout));

    return () => { disposed = true; window.clearTimeout(timeout); controller.abort(); };
  }, [attempt]);

  if (!error) return null;
  return (
    <div role="alert" className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-lg rounded-xl bg-red-950 p-4 text-sm text-white">
      <p>{error}</p>
      <button type="button" className="mt-2 underline" onClick={() => { setError(null); setAttempt(attempt + 1); }}>
        Повторить
      </button>
    </div>
  );
}
