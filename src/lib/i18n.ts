import type { Locale } from "@/i18n/config";

type WithEn = { en?: unknown };

/**
 * Localised field: German lives in the model's own column, English in its
 * `en` JSON under the same key. Empty English falls back to German.
 */
export function loc<T extends WithEn, K extends keyof T & string>(entity: T, field: K, lang: Locale): T[K] {
  if (lang !== "de" && entity.en && typeof entity.en === "object") {
    const v = (entity.en as Record<string, unknown>)[field];
    if (typeof v === "string" ? v.trim() !== "" : v != null) return v as T[K];
  }
  return entity[field];
}

/** Return a shallow copy with the given fields localised. */
export function localize<T extends WithEn>(entity: T, fields: (keyof T & string)[], lang: Locale): T {
  if (lang === "de") return entity;
  const out = { ...entity };
  for (const f of fields) out[f] = loc(entity, f, lang);
  return out;
}

const DATE_LOCALE: Record<Locale, string> = { de: "de-DE", en: "en-GB" };

export function formatDate(d: Date, lang: Locale, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", year: "numeric" }) {
  return new Intl.DateTimeFormat(DATE_LOCALE[lang], opts).format(d);
}

export function formatDuration(sec: number | null | undefined): string {
  if (!sec || sec < 0) return "–:––";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}
