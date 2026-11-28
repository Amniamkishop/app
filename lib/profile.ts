export const languages = [
  { value: "ru", label: "🇷🇺 RU" },
  { value: "md", label: "🇲🇩 MD" },
  { value: "en", label: "🇬🇧 EN" },
] as const;
export type Language = (typeof languages)[number]["value"];

export function telegramLanguage(code?: string | null): Language {
  const language = code?.trim().toLowerCase().split(/[-_]/)[0];
  if (language === "ro" || language === "md" || language === "mo") return "md";
  return language === "en" ? "en" : "ru";
}

export type Profile = {
  first_name: string;
  last_name: string;
  phone: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  language: Language;
};

export function parseProfile(value: unknown): Profile {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Некорректные данные профиля.");
  const data = value as Record<string, unknown>;
  const allowed = ["first_name", "last_name", "phone", "address", "latitude", "longitude", "language"];
  if (Object.keys(data).some((key) => !allowed.includes(key))) throw new Error("Недопустимое поле профиля.");
  const text = (key: string, max: number) => {
    const item = data[key];
    if (typeof item !== "string" || item.trim().length > max || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(item)) throw new Error("Проверьте длину и формат полей.");
    return item.trim();
  };
  const first_name = text("first_name", 100);
  if (!first_name) throw new Error("Укажите имя.");
  const last_name = text("last_name", 100);
  const phone = text("phone", 40).replace(/[\s().-]/g, "");
  if (phone && !/^\+[1-9]\d{6,14}$/.test(phone)) throw new Error("Укажите телефон с кодом страны, например +37360123456.");
  const address = text("address", 500);
  const { latitude, longitude } = data;
  if (latitude !== null || longitude !== null) {
    if (typeof latitude !== "number" || typeof longitude !== "number" || !Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) throw new Error("Некорректная геопозиция.");
  }
  if (!languages.some(({ value }) => value === data.language)) throw new Error("Неизвестный язык.");
  return { first_name, last_name, phone, address, latitude: latitude as number | null, longitude: longitude as number | null, language: data.language as Language };
}
