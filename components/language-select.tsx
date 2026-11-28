"use client";

import { IoChevronDown } from "react-icons/io5";
import { useLanguage } from "@/hooks/use-language";
import { languages } from "@/lib/profile";

export function LanguageSelect({ languageCode }: { languageCode?: string }) {
  const { language, setLanguage } = useLanguage(languageCode);

  return (
    <div className="relative shrink-0">
      <select
        aria-label="Язык интерфейса"
        value={language}
        onChange={(event) => {
          const selected = languages.find(({ value }) => value === event.target.value);
          if (selected) setLanguage(selected.value);
        }}
        className="h-13.5 cursor-pointer appearance-none rounded-full border border-border/70 bg-card/90 py-3 pr-7 pl-3 text-sm font-semibold text-card-foreground shadow-sm shadow-foreground/5 ring-1 ring-inset ring-background/60 backdrop-blur-xl transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring dark:shadow-black/20 dark:ring-foreground/5 motion-reduce:transition-none"
      >
        {languages.map(({ value, label }) => (
          <option key={value} value={value} className="bg-popover text-popover-foreground">{label}</option>
        ))}
      </select>
      <IoChevronDown aria-hidden="true" className="pointer-events-none absolute top-1/2 right-2.5 size-3 -translate-y-1/2 text-muted-foreground" />
    </div>
  );
}
