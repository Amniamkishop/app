"use client";

import { useEffect, useState } from "react";
import { useTelegramUser } from "@/hooks/use-telegram-user";
import { ProfileEditor } from "@/components/profile-editor";
import { telegramLanguage, type Profile } from "@/lib/profile";
import { initializeLanguage } from "@/hooks/use-language";

export default function ProfilePage() {
  const { user } = useTelegramUser();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let controller: AbortController | undefined;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    let loaded = false;
    async function load() {
      if (loaded) return;
      controller?.abort();
      clearTimeout(timeout);
      const current = new AbortController();
      controller = current;
      timeout = setTimeout(() => current.abort(), 15000);
      try {
        const response = await fetch("/api/profile", { credentials: "same-origin", cache: "no-store", signal: current.signal });
        const result = await response.json();
        if (current !== controller) return;
        if (!response.ok) throw new Error(result.error || "Не удалось загрузить профиль.");
        loaded = true;
        initializeLanguage(result.profile.language);
        setProfile(result.profile); setError(null);
      } catch (reason) {
        if (current !== controller) return;
        setError(current.signal.aborted ? "Сервер не ответил. Повторите загрузку." : reason instanceof Error ? reason.message : "Не удалось загрузить профиль.");
      } finally {
        if (current === controller) { clearTimeout(timeout); setLoading(false); }
      }
    }
    void load();
    window.addEventListener("telegram-auth-changed", load);
    return () => {
      const pending = controller;
      controller = undefined;
      pending?.abort(); clearTimeout(timeout);
      window.removeEventListener("telegram-auth-changed", load);
    };
  }, [attempt]);

  const initial: Profile | null = user ? profile ?? {
    first_name: user.first_name ?? "", last_name: user.last_name ?? "", phone: "", address: "",
    latitude: null, longitude: null, language: telegramLanguage(user.language_code),
  } : null;

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-6 text-foreground sm:px-6 sm:py-10">
      <div className="mb-6"><p className="text-sm text-muted-foreground">Всё нужное для следующих покупок</p><h2 className="mt-1 text-3xl font-semibold tracking-tight">Ваш профиль</h2></div>
      {error && <div role="alert" className="mb-4 rounded-2xl border border-border bg-card p-4 text-sm"><p>{error}</p><p className="mt-1 text-muted-foreground">Сохранение пока недоступно.</p><button type="button" className="mt-2 rounded-md py-1 font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring" onClick={() => { setLoading(true); setAttempt((value) => value + 1); }}>Повторить загрузку</button></div>}
      {loading || !user || !initial ? <div role="status" className="rounded-[2rem] border border-border bg-card p-8 text-muted-foreground">Загружаем профиль…</div> : <ProfileEditor key={JSON.stringify(profile) + user.id} user={user} initial={initial} canSave={profile !== null} />}
    </main>
  );
}
