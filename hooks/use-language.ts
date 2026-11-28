"use client";

import { useSyncExternalStore } from "react";
import { languages, telegramLanguage, type Language } from "@/lib/profile";

const key = "amniamki-language";
let memory: Language | null = null;
function subscribe(callback: () => void) {
  window.addEventListener("shop-language-changed", callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener("shop-language-changed", callback);
    window.removeEventListener("storage", callback);
  };
}
function snapshot(): Language | null {
  try {
    const stored = localStorage.getItem(key);
    return languages.find(({ value }) => value === stored)?.value ?? memory;
  } catch { return memory; }
}
export function setLanguage(language: Language) {
  memory = language;
  try { localStorage.setItem(key, language); } catch { /* Session-only preference when storage is unavailable. */ }
  window.dispatchEvent(new Event("shop-language-changed"));
}
export function initializeLanguage(language: Language) {
  if (snapshot() === null) setLanguage(language);
}
export function useLanguage(languageCode?: string) {
  const selected = useSyncExternalStore(subscribe, snapshot, () => null);
  return { language: selected ?? telegramLanguage(languageCode), setLanguage };
}
