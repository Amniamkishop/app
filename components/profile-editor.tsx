"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { isTMA, locationManager, requestContactFp, type User } from "@tma.js/sdk";
import { IoCheckmarkOutline, IoLocationOutline, IoPersonOutline, IoCallOutline, IoLanguageOutline, IoPaperPlaneOutline } from "react-icons/io5";
import { LanguageSelect } from "@/components/language-select";
import { PhoneInput } from "@/components/ui/phone-input";
import { useLanguage } from "@/hooks/use-language";
import { parseProfile, type Profile } from "@/lib/profile";

const card = "rounded-[2rem] border border-border/70 bg-card/90 p-5 shadow-sm shadow-foreground/5 ring-1 ring-inset ring-background/60 backdrop-blur-xl sm:p-7 dark:shadow-black/20 dark:ring-foreground/5";
const input = "mt-2 w-full min-w-0 rounded-2xl border border-border bg-background/70 px-4 py-3 text-base text-foreground outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/20 placeholder:text-muted-foreground/70 disabled:opacity-60";
const secondary = "inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-border bg-secondary/70 px-4 py-2.5 text-sm font-medium text-secondary-foreground transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50";

export function ProfileEditor({ user, initial, canSave }: { user: User; initial: Profile; canSave: boolean }) {
  const [saved, setSaved] = useState(initial);
  const [draft, setDraft] = useState(initial);
  const [busy, setBusy] = useState<"save" | "phone" | "location" | null>(null);
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);
  const [photoFailed, setPhotoFailed] = useState(false);
  const { language, setLanguage } = useLanguage(user.language_code);
  const request = useRef<AbortController | null>(null);
  const dirty = JSON.stringify({ ...draft, language }) !== JSON.stringify(saved);
  useEffect(() => () => request.current?.abort(), []);

  const change = (field: "first_name" | "last_name" | "phone" | "address", value: string) => {
    setDraft((current) => ({ ...current, [field]: value }));
    setNotice(null);
  };

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !canSave) return;
    let profile: Profile;
    try { profile = parseProfile({ ...draft, language }); }
    catch (error) { setNotice({ text: (error as Error).message, error: true }); return; }
    const controller = new AbortController();
    request.current = controller;
    setBusy("save"); setNotice(null);
    const timeout = window.setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch("/api/profile", {
        method: "PUT", credentials: "same-origin", signal: controller.signal,
        headers: { "Content-Type": "application/json", "X-Profile-Update": "1" },
        body: JSON.stringify(profile),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Не удалось сохранить изменения.");
      setDraft(result.profile); setSaved(result.profile);
      setNotice({ text: "Изменения сохранены." });
    } catch (error) {
      setNotice({ text: controller.signal.aborted ? "Сервер не ответил. Попробуйте ещё раз." : error instanceof Error ? error.message : "Не удалось сохранить изменения.", error: true });
    } finally { window.clearTimeout(timeout); setBusy(null); }
  }

  async function fromTelegram(kind: "phone" | "location") {
    if (busy) return;
    if (!isTMA()) { setNotice({ text: "Откройте магазин в Telegram или заполните поле вручную.", error: true }); return; }
    const controller = new AbortController();
    request.current = controller;
    setBusy(kind); setNotice(null);
    try {
      if (kind === "phone") {
        if (!requestContactFp.isAvailable()) throw new Error("Этот Telegram не поддерживает передачу телефона. Введите номер вручную.");
        const result = await requestContactFp({ timeout: 60000, abortSignal: controller.signal })();
        if (result._tag === "Left") throw new Error("Телефон не получен: разрешение не выдано или Telegram не ответил. Можно повторить или ввести номер вручную.");
        if (result.right.contact.user_id !== user.id) throw new Error("Получен контакт другого пользователя.");
        const phone = result.right.contact.phone_number;
        setDraft((current) => ({ ...current, phone: phone.startsWith("+") ? phone : `+${phone}` }));
        setNotice({ text: "Телефон получен. Нажмите «Сохранить изменения»." });
      } else {
        if (!locationManager.isSupported()) throw new Error("Этот Telegram не поддерживает геолокацию. Введите адрес вручную.");
        if (!locationManager.isMounted()) await locationManager.mount({ timeout: 10000, abortSignal: controller.signal });
        if (!locationManager.isAvailable()) throw new Error("Геолокация недоступна на устройстве. Введите адрес вручную.");
        const position = await locationManager.requestLocation({ timeout: 60000, abortSignal: controller.signal });
        if (!position) throw new Error("Доступ к геолокации не предоставлен. Можно указать адрес вручную.");
        setDraft((current) => ({ ...current, latitude: position.latitude, longitude: position.longitude }));
        setNotice({ text: "Геопозиция получена. Уточните улицу, дом и квартиру и сохраните изменения." });
      }
    } catch (error) {
      if (!controller.signal.aborted) setNotice({ text: error instanceof Error ? error.message : "Не удалось получить данные. Заполните поле вручную.", error: true });
    } finally { setBusy(null); }
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <section className={`${card} relative overflow-hidden`} aria-label="Ваш аккаунт">
        <div aria-hidden="true" className="pointer-events-none absolute -top-20 -right-12 size-60 rounded-full bg-primary/5 blur-3xl" />
        <div className="relative flex items-center gap-5">
          <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-secondary text-2xl font-semibold text-secondary-foreground ring-4 ring-background sm:size-24">
            {user.photo_url && !photoFailed ? <Image src={user.photo_url} width={96} height={96} alt="" unoptimized className="size-full object-cover" onError={() => setPhotoFailed(true)} /> : <IoPersonOutline className="size-9" aria-hidden="true" />}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium tracking-widest text-muted-foreground uppercase">Мой аккаунт</p>
            <h1 className="mt-2 break-words text-2xl font-semibold tracking-tight sm:text-3xl">{[saved.first_name, saved.last_name].filter(Boolean).join(" ") || "Профиль"}</h1>
            <p className="mt-1 break-all text-sm text-muted-foreground">{user.username ? `@${user.username}` : `ID ${user.id}`}</p>
          </div>
        </div>
      </section>

      <fieldset disabled={busy !== null} className="space-y-4">
        <section className={card} aria-labelledby="personal-title">
          <h2 id="personal-title" className="flex items-center gap-2 text-base font-semibold"><IoPersonOutline aria-hidden="true" className="size-5 text-muted-foreground" />Личные данные</h2>
          <p className="mt-1 text-sm text-muted-foreground">Как к вам обращаться при оформлении заказа.</p>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium">Имя<input autoComplete="given-name" name="first_name" required maxLength={100} className={input} value={draft.first_name} onChange={(e) => change("first_name", e.target.value)} /></label>
            <label className="text-sm font-medium">Фамилия<input autoComplete="family-name" name="last_name" maxLength={100} className={input} placeholder="Необязательно" value={draft.last_name} onChange={(e) => change("last_name", e.target.value)} /></label>
          </div>
          <p className="mt-3 text-xs leading-5 text-muted-foreground">Изменения сохраняются в магазине и не меняют ваш профиль Telegram.</p>
        </section>

        <section className={card} aria-labelledby="phone-title">
          <h2 id="phone-title" className="flex items-center gap-2 text-base font-semibold"><IoCallOutline aria-hidden="true" className="size-5 text-muted-foreground" />Телефон</h2>
          <label htmlFor="profile-phone" className="mt-4 block text-sm font-medium">Номер с кодом страны</label>
          <PhoneInput id="profile-phone" value={draft.phone} onChange={(value) => change("phone", value)} disabled={busy !== null} />
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button type="button" className={secondary} onClick={() => void fromTelegram("phone")}><IoPaperPlaneOutline aria-hidden="true" />{busy === "phone" ? "Ждём разрешение…" : "Получить из Telegram"}</button>
            <p className="text-xs text-muted-foreground">Только с вашего разрешения</p>
          </div>
        </section>

        <section className={card} aria-labelledby="address-title">
          <h2 id="address-title" className="flex items-center gap-2 text-base font-semibold"><IoLocationOutline aria-hidden="true" className="size-5 text-muted-foreground" />Адрес доставки</h2>
          <label className="mt-4 block text-sm font-medium">Город, улица, дом и квартира<textarea autoComplete="street-address" name="address" rows={3} maxLength={500} className={`${input} resize-y`} placeholder="Например: Кишинёв, ул. …, дом …, кв. …" value={draft.address} onChange={(e) => change("address", e.target.value)} /></label>
          <button type="button" className={`${secondary} mt-4`} onClick={() => void fromTelegram("location")}><IoLocationOutline aria-hidden="true" />{busy === "location" ? "Определяем местоположение…" : "Поделиться геопозицией"}</button>
          <p className="mt-3 text-xs leading-5 text-muted-foreground">Telegram передаст координаты. Улицу, дом и квартиру укажите вручную — текущая геопозиция может отличаться от адреса доставки.</p>
          {draft.latitude !== null && draft.longitude !== null && <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-muted p-3 text-sm">
            <span className="inline-flex items-center gap-2"><IoCheckmarkOutline aria-hidden="true" />{draft.latitude.toFixed(5)}, {draft.longitude.toFixed(5)}</span>
            <button type="button" className="rounded-md px-2 py-1 text-muted-foreground underline underline-offset-4 hover:text-foreground" onClick={() => setDraft((current) => ({ ...current, latitude: null, longitude: null }))}>Убрать</button>
          </div>}
        </section>

        <section className={`${card} flex flex-wrap items-center justify-between gap-4`} aria-labelledby="language-title">
          <div><h2 id="language-title" className="flex items-center gap-2 text-base font-semibold"><IoLanguageOutline aria-hidden="true" className="size-5 text-muted-foreground" />Язык</h2><p className="mt-1 text-xs text-muted-foreground">Предпочитаемый язык общения.</p></div>
          <LanguageSelect languageCode={user.language_code} />
        </section>
      </fieldset>

      {notice && <p role={notice.error ? "alert" : "status"} className={`rounded-2xl border p-4 text-sm ${notice.error ? "border-destructive/20 bg-destructive/5 text-destructive" : "border-border bg-card text-foreground"}`}>{notice.text}</p>}
      <div className="flex flex-wrap items-center gap-3 pt-2">
        <button type="submit" disabled={!canSave || !dirty || busy !== null} className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-45"><IoCheckmarkOutline aria-hidden="true" className="size-5" />{busy === "save" ? "Сохраняем…" : "Сохранить изменения"}</button>
        <button type="button" disabled={!dirty || busy !== null} className={secondary} onClick={() => { setDraft(saved); setLanguage(saved.language); setNotice(null); }}>Отменить</button>
      </div>
      <p className="text-center text-xs leading-5 text-muted-foreground">Телефон и адрес необязательны. Их можно заполнить перед заказом.</p>
    </form>
  );
}
