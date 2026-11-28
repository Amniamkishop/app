import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth/admin";
import { getAdminUsers } from "@/lib/admin/users";
import { AdminUsersTable } from "@/components/admin-users-table";

export default function AdminPage() {
  return <Suspense fallback={<p role="status" className="p-6 text-sm text-muted-foreground">Загружаем пользователей…</p>}><AdminContent /></Suspense>;
}

async function AdminContent() {
  const admin = await requireAdmin();
  let users;
  try {
    users = await getAdminUsers();
  } catch {
    return <section role="alert" className="rounded-xl border border-border bg-card p-6 text-card-foreground">
      <h1 className="text-xl font-semibold">Пользователи</h1>
      <p className="mt-2 text-sm text-muted-foreground">Не удалось загрузить список. Попробуйте обновить страницу.</p>
    </section>;
  }

  return <AdminUsersTable users={users} adminId={admin.id} />;
}
