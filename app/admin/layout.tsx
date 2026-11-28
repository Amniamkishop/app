import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { requireAdmin } from "@/lib/auth/admin";
import { AdminNavigation } from "@/components/admin-navigation";

export const metadata: Metadata = {
  title: "Админка",
  description: "Панель администратора Amniamki Shop",
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<p role="status" className="p-6 text-sm text-muted-foreground">Проверяем доступ…</p>}>
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}

async function AdminShell({ children }: { children: ReactNode }) {
  await requireAdmin();

  return (
    <div className="flex flex-1 flex-col bg-muted/30">
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-10">
        <AdminNavigation />
        {children}
      </main>
    </div>
  );
}
