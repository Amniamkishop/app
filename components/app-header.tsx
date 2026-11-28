"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { IoPersonOutline } from "react-icons/io5";
import { cn } from "@/lib/utils";
import { useTelegramUser } from "@/hooks/use-telegram-user";
import { LanguageSelect } from "@/components/language-select";
import { AnimatedThemeToggler } from "@/components/ui/animated-theme-toggler";

function UserName({ name }: { name: string }) {
  const measurement = useRef<HTMLSpanElement>(null);
  const [overflows, setOverflows] = useState(false);

  useEffect(() => {
    const element = measurement.current;
    if (!element) return;
    const observer = new ResizeObserver(() => {
      setOverflows(element.scrollWidth > element.clientWidth);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [name]);

  const characters = Array.from(name);
  const shortened = characters.length > 11
    ? `${characters.slice(0, 4).join("")}...${characters.slice(-4).join("")}`
    : name;

  return (
    <span className="grid min-w-0 max-w-48 text-base font-black" title={name} aria-label={name}>
      {/* Keep the full name in layout so shortening does not change the measured width. */}
      <span ref={measurement} aria-hidden="true" className="invisible col-start-1 row-start-1 overflow-hidden whitespace-nowrap">{name}</span>
      <span aria-hidden="true" className="col-start-1 row-start-1 overflow-hidden whitespace-nowrap">{overflows ? shortened : name}</span>
    </span>
  );
}

export function AppHeader({ className }: { className?: string }) {
  const { user } = useTelegramUser();
  const [failedPhoto, setFailedPhoto] = useState<string | null>(null);
  const fullName = [user?.first_name, user?.last_name].filter(Boolean).join(" ").trim();
  const username = user?.username?.trim();
  const name = username ? `@${username}` : fullName || (user ? String(user.id) : "Загрузка…");
  const initials = [user?.first_name, user?.last_name]
    .map((part) => Array.from(part?.trim() ?? "")[0] ?? "")
    .join("").toUpperCase();
  const photo = user?.photo_url;

  return (
    <header className={cn("flex w-full items-center justify-between gap-2 px-4 pt-[calc(12px+env(safe-area-inset-top,0px))] pb-3 sm:px-6", className)}>
      <Link href="/profile" aria-label={`Открыть профиль: ${name}`} className="flex min-w-0 max-w-full items-center gap-3 rounded-full border border-border/70 bg-card/90 py-1.5 pr-4 pl-1.5 text-card-foreground shadow-sm shadow-foreground/5 ring-1 ring-inset ring-background/60 backdrop-blur-xl transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring dark:shadow-black/20 dark:ring-foreground/5 motion-reduce:transition-none">
        <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-secondary text-sm font-semibold text-secondary-foreground ring-1 ring-border/60">
          {photo && photo !== failedPhoto ? (
            <Image src={photo} alt="" width={40} height={40} unoptimized
              className="size-full object-cover" onError={() => setFailedPhoto(photo)} />
          ) : initials ? (
            <span aria-hidden="true">{initials}</span>
          ) : (
            <IoPersonOutline className="size-5" aria-hidden="true" />
          )}
        </div>
        <UserName key={name} name={name} />
      </Link>
      <div className="ml-auto flex shrink-0 items-center gap-2">
      <LanguageSelect languageCode={user?.language_code} />
      <AnimatedThemeToggler
        aria-label="Переключить цветовую тему"
        title="Переключить цветовую тему"
        className="flex size-13.5 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border/70 bg-card/90 text-card-foreground shadow-sm shadow-foreground/5 ring-1 ring-inset ring-background/60 backdrop-blur-xl transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring dark:shadow-black/20 dark:ring-foreground/5 motion-reduce:transition-none [&_svg]:size-5"
      />
      </div>
    </header>
  );
}
