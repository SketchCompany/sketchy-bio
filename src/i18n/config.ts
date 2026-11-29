// Locales. German is the default and lives at unprefixed URLs (/music),
// English under /en (/en/music). src/proxy.ts rewrites unprefixed paths to /de.
export const LOCALES = ["de", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "de";

export function isLocale(v: string): v is Locale {
  return (LOCALES as readonly string[]).includes(v);
}

/** Public URL path for a locale: ("de", "/music") → "/music", ("en", "/") → "/en". */
export function localePath(lang: Locale, path = "/"): string {
  const p = path.startsWith("/") ? path : `/${path}`;
  if (lang === DEFAULT_LOCALE) return p;
  return p === "/" ? `/${lang}` : `/${lang}${p}`;
}

/** Strip a leading locale prefix from a public pathname. */
export function stripLocale(pathname: string): { lang: Locale; path: string } {
  const m = pathname.match(/^\/(de|en)(\/.*)?$/);
  if (m) return { lang: m[1] as Locale, path: m[2] || "/" };
  return { lang: DEFAULT_LOCALE, path: pathname || "/" };
}

export const OG_LOCALE: Record<Locale, string> = { de: "de_DE", en: "en_US" };
