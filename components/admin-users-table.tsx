"use client";

import { useState } from "react";
import { IoSearchOutline } from "react-icons/io5";
import type { AdminUser } from "@/lib/admin/users";
import { AdminUserAvatar } from "@/components/admin-user-avatar";
import { AdminUserControls } from "@/components/admin-user-controls";
import { filterAdminUsers } from "@/lib/admin/user-search";

const columns = [
  "Аватарка", "ID", "Telegram ID", "Имя", "Фамилия", "Username",
  "Язык", "Telegram Premium", "Разрешены сообщения", "Роль", "Заблокирован",
  "Дата создания", "Дата обновления", "Последний вход",
];
const dateFormat = new Intl.DateTimeFormat("ru-RU", {
  dateStyle: "short", timeStyle: "medium", timeZone: "Europe/Chisinau",
});
function dateCell(value: string | null) {
  if (!value || !Number.isFinite(Date.parse(value))) return "—";
  return <time dateTime={value}>{dateFormat.format(new Date(value))}</time>;
}
const booleanCell = (value: boolean | null) => value === null ? "—" : value ? "Да" : "Нет";

export function AdminUsersTable({ users, adminId }: { users: AdminUser[]; adminId: string }) {
  const [query, setQuery] = useState("");
  const [pageSize, setPageSize] = useState(25);
  const [requestedPage, setPage] = useState(1);
  const filtered = filterAdminUsers(users, query);
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const page = Math.min(requestedPage, pageCount);
  const offset = (page - 1) * pageSize;
  const visible = filtered.slice(offset, offset + pageSize);
  const pagingButton = "min-h-10 rounded-full border border-border bg-card px-4 py-2 text-sm transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-40";

  return (
    <section className="min-w-0 space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">Пользователи <span className="text-base font-normal text-muted-foreground">({users.length})</span></h1>
        <p className="text-xs text-muted-foreground">Даты по времени Кишинёва</p>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <label className="min-w-0 flex-1 basis-64 text-sm font-medium">
          Поиск пользователей
          <div className="relative mt-2">
            <IoSearchOutline aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground" />
            <input type="search" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder="Имя, @username или Telegram ID" className="h-11 w-full rounded-full border border-border bg-card pr-4 pl-10 text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring" />
          </div>
        </label>
        <label className="text-sm font-medium">Строк на странице
          <select value={pageSize} onChange={(event) => { setPageSize(Number(event.target.value)); setPage(1); }} className="mt-2 block h-11 min-w-28 cursor-pointer rounded-full border border-border bg-card px-4 text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring">
            {[25, 50, 100].map((size) => <option key={size} value={size}>{size}</option>)}
          </select>
        </label>
      </div>
      <p role="status" className="text-sm text-muted-foreground">
        {filtered.length ? `${offset + 1}–${Math.min(offset + pageSize, filtered.length)} из ${filtered.length}` : "0 пользователей"}
        {query.trim() && ` · Всего в базе: ${users.length}`}
      </p>
      <div role="region" aria-label="Таблица пользователей — горизонтальная прокрутка" tabIndex={0} className="max-h-[70dvh] overflow-auto rounded-xl border border-border bg-card text-card-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
        <table className="w-full whitespace-nowrap text-left text-sm">
          <caption className="sr-only">Все поля аккаунтов. Сначала администраторы, затем пользователи; внутри роли — от новых аккаунтов к старым.</caption>
          <thead className="sticky top-0 z-10 bg-secondary text-secondary-foreground">
            <tr>{columns.map((column) => <th key={column} scope="col" className="border-b border-border px-4 py-3 text-xs font-semibold">{column}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-border">
            {visible.map((user) => (
              <tr key={user.id} className="transition-colors hover:bg-muted/60 [&>td]:px-4 [&>td]:py-3">
                <td><AdminUserAvatar src={user.photo_url} /></td>
                <td className="font-mono text-xs select-text">{user.id}</td>
                <td className="font-mono text-xs select-text">{user.telegram_id ?? "—"}</td>
                <td>{user.first_name || "—"}</td>
                <td>{user.last_name || "—"}</td>
                <td className="select-text">{user.username ? `@${user.username}` : "—"}</td>
                <td>{user.language_code || "—"}</td>
                <td>{booleanCell(user.is_premium)}</td>
                <td>{booleanCell(user.allows_write_to_pm)}</td>
                <AdminUserControls key={`${user.role}-${user.is_blocked}-${user.updated_at}`} id={user.id} role={user.role} blocked={user.is_blocked} isSelf={user.id === adminId} />
                <td className="tabular-nums">{dateCell(user.created_at)}</td>
                <td className="tabular-nums">{dateCell(user.updated_at)}</td>
                <td className="tabular-nums">{dateCell(user.last_login_at)}</td>
              </tr>
            ))}
            {visible.length === 0 && <tr><td colSpan={columns.length} className="p-8 text-center text-muted-foreground">{query.trim() ? "Ничего не найдено. Попробуйте другой запрос." : "Пользователей пока нет."}</td></tr>}
          </tbody>
        </table>
      </div>
      <nav aria-label="Страницы пользователей" className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">Страница {page} из {pageCount}</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={pagingButton} disabled={page === 1} onClick={() => setPage(1)} aria-label="Первая страница">«</button>
          <button type="button" className={pagingButton} disabled={page === 1} onClick={() => setPage(page - 1)}>Назад</button>
          <button type="button" className={pagingButton} disabled={page === pageCount} onClick={() => setPage(page + 1)}>Далее</button>
          <button type="button" className={pagingButton} disabled={page === pageCount} onClick={() => setPage(pageCount)} aria-label="Последняя страница">»</button>
        </div>
      </nav>
    </section>
  );
}
