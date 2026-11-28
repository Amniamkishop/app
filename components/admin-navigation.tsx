"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function AdminNavigation() {
  const pathname = usePathname();
  return <nav aria-label="Разделы админки" className="mb-6 flex flex-wrap gap-2">
    {[{ href: "/admin", label: "Пользователи" }, { href: "/admin/products", label: "Товары" }].map(({ href, label }) => (
      <Link key={href} href={href} prefetch={false} aria-current={pathname === href ? "page" : undefined} className="rounded-full border border-border bg-card px-5 py-2.5 text-sm font-medium text-card-foreground transition-colors hover:bg-accent aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">{label}</Link>
    ))}
  </nav>;
}
