"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { IoChevronDown } from "react-icons/io5";

export function AdminUserControls({ id, role, blocked, isSelf }: { id: string; role: string; blocked: boolean; isSelf: boolean }) {
  const router = useRouter();
  const [current, setCurrent] = useState({ role, is_blocked: blocked });
  const [saving, setSaving] = useState<"role" | "is_blocked" | null>(null);
  const [error, setError] = useState<{ field: string; message: string } | null>(null);
  const [refreshing, startTransition] = useTransition();
  const disabled = isSelf || saving !== null || refreshing;

  async function update(field: "role" | "is_blocked", value: string | boolean) {
    if (disabled) return;
    setSaving(field); setError(null);
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(`/api/admin/users/${id}`, {
        method: "PATCH", credentials: "same-origin", signal: controller.signal,
        headers: { "Content-Type": "application/json", "X-Admin-Update": "1" },
        body: JSON.stringify({ [field]: value }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Не удалось сохранить изменение.");
      setCurrent({ role: result.user.role, is_blocked: result.user.is_blocked });
      startTransition(() => router.refresh());
    } catch (reason) {
      setError({ field, message: controller.signal.aborted ? "Сервер не ответил. Обновите страницу, чтобы проверить результат." : reason instanceof Error ? reason.message : "Не удалось сохранить изменение." });
    } finally { window.clearTimeout(timeout); setSaving(null); }
  }

  return <>
    <td>
      <div className="relative inline-flex">
        <select aria-label={`Роль пользователя ${id}`} disabled={disabled} value={current.role}
          title={isSelf ? "Свою роль изменить нельзя" : "Роль пользователя"}
          onChange={(event) => void update("role", event.target.value)}
          className="min-h-10 cursor-pointer appearance-none rounded-full border border-border bg-background py-2 pr-9 pl-4 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50">
          <option value="admin">admin</option><option value="user">user</option>
        </select>
        <IoChevronDown className="pointer-events-none absolute top-1/2 right-3 size-3 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
      </div>
      {saving === "role" && <p role="status" className="mt-1 text-xs text-muted-foreground">Сохраняем…</p>}
      {error?.field === "role" && <p role="alert" className="mt-2 max-w-56 whitespace-normal text-xs text-destructive">{error.message}</p>}
    </td>
    <td>
      <button type="button" role="switch" aria-checked={current.is_blocked} aria-label={`Блокировка пользователя ${id}`} disabled={disabled}
        title={isSelf ? "Свой аккаунт заблокировать нельзя" : current.is_blocked ? "Разблокировать" : "Заблокировать"}
        onClick={() => void update("is_blocked", !current.is_blocked)}
        className="group inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card disabled:cursor-not-allowed disabled:opacity-50">
        <span className="flex h-6 w-11 items-center rounded-full border border-border bg-muted p-0.5 transition-colors group-aria-checked:bg-destructive motion-reduce:transition-none">
          <span className="size-4.5 rounded-full bg-foreground shadow-sm transition-transform group-aria-checked:translate-x-5 group-aria-checked:bg-white motion-reduce:transition-none" />
        </span>
        <span className="text-xs text-muted-foreground">{current.is_blocked ? "Да" : "Нет"}</span>
      </button>
      {saving === "is_blocked" && <p role="status" className="mt-1 text-xs text-muted-foreground">Сохраняем…</p>}
      {error?.field === "is_blocked" && <p role="alert" className="mt-2 max-w-56 whitespace-normal text-xs text-destructive">{error.message}</p>}
    </td>
  </>;
}
