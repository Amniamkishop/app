"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { IoHomeOutline, IoCartOutline, IoPersonOutline, IoShieldCheckmarkOutline } from "react-icons/io5";
import { FcLike } from "react-icons/fc";
import { useIsAdmin } from "@/hooks/use-is-admin";
import { cn } from "@/lib/utils";

const shopItems = [
  { href: "/", label: "Главная", icon: IoHomeOutline },
  { href: "/saved", label: "Сохранённые", icon: FcLike },
  { href: "/cart", label: "Корзина", icon: IoCartOutline },
  { href: "/profile", label: "Профиль", icon: IoPersonOutline },
];
const adminItem = { href: "/admin", label: "Админка", icon: IoShieldCheckmarkOutline };

export function BottomNavigation({ className }: {className?: string}) {
  const pathname = usePathname();
  const isAdmin = useIsAdmin();
  const items = isAdmin ? [...shopItems, adminItem] : shopItems;

  return (
    <div className={cn("fixed inset-x-0 bottom-0 z-50 flex justify-center py-3 px-2", className)}>
      <nav aria-label="Основная навигация" className="relative isolate grid gap-2 w-full max-w-115 auto-cols-fr grid-flow-col rounded-full border border-border/70 bg-card/90 text-card-foreground shadow-xl shadow-foreground/10 ring-1 ring-inset ring-background/60 backdrop-blur-xl backdrop-saturate-150 px-2 py-1.5 dark:shadow-black/30 dark:ring-foreground/5">
        {items.map(({ href, label, icon: Icon }, index) => {
          const isActive = href === "/" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

          return <NavigationItem key={`nav-item-${index}`} href={href} label={label} icon={Icon} isActive={isActive} />; 
        })}
      </nav>
    </div>
  );
}

function NavigationItem({ href, label, icon: Icon, isActive }: { href: string; label: string; icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>; isActive: boolean }) {
  return (
    <Link
      href={href}
      prefetch={href === "/admin" ? false : undefined}
      aria-current={isActive ? "page" : undefined}
      draggable={false}
      className="flex min-h-11 min-w-11 items-center justify-center rounded-full text-sm font-medium text-muted-foreground transition-[color,background-color,box-shadow] duration-200 [-webkit-tap-highlight-color:transparent] [-webkit-touch-callout:none] hover:bg-accent hover:text-accent-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground aria-[current=page]:shadow-sm aria-[current=page]:shadow-primary/15 motion-reduce:transition-none"
    >
      <Icon className="size-6.25 shrink-0" aria-hidden={true} />
      <span className="sr-only">{label}</span>
    </Link>
  );
}
