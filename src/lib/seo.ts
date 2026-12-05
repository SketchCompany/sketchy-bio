import type { Metadata } from "next";
import { getSite } from "@/lib/site";
import { DEFAULT_LOCALE, LOCALES, localePath, OG_LOCALE, type Locale } from "@/i18n/config";


export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? process.env.NEXTAUTH_URL ?? "http://localhost:3000").replace(/\/$/, "");
}

export function absUrl(path: string): string {
  return /^https?:\/\//.test(path) ? path : `${siteUrl()}${path.startsWith("/") ? "" : "/"}${path}`;
}

/** hreflang map for a locale-independent path ("/music"). */
export function languageAlternates(path: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const l of LOCALES) out[l] = localePath(l, path);
  out["x-default"] = localePath(DEFAULT_LOCALE, path);
  return out;
}

const DEFAULT_DESC: Record<Locale, string> = {
  de: "Musik, Releases, Videos und Links.",
  en: "Music, releases, videos and links.",
};

/**
 * Site-wide metadata from the admin-entered profile. Pages extend it via
 * pageMetadata(), which adds canonical + hreflang + per-page OG.
 */
export async function baseSiteMetadata(lang: Locale): Promise<Metadata> {
  const site = await getSite(lang);
  const { name } = site;
  const description = (site.tagline || site.bio || DEFAULT_DESC[lang]).slice(0, 200);
  const socials = site.social.map((s) => s.label?.trim()).filter(Boolean) as string[];
  const verification = site.profile?.googleSiteVerification?.trim();
  return {
    metadataBase: new URL(siteUrl()),
    title: { default: name, template: `%s · ${name}` },
    description,
    applicationName: name,
    authors: [{ name }],
    creator: name,
    publisher: name,
    keywords: Array.from(new Set([name, `${name} music`, "music", "artist", "producer", "new music", ...socials])),
    // Square icons (scripts/make-icons.mjs): Google drops non-square favicons from results.
    icons: {
      icon: [
        { url: "/icon-48.png", sizes: "48x48", type: "image/png" },
        { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
        { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
      ],
      apple: { url: "/apple-icon.png", sizes: "180x180" },
    },
    openGraph: {
      type: "website",
      siteName: name,
      title: name,
      description,
      url: localePath(lang, "/"),
      locale: OG_LOCALE[lang],
      alternateLocale: LOCALES.filter((l) => l !== lang).map((l) => OG_LOCALE[l]),
      images: [{ url: site.ogImage, alt: name }],
    },
    twitter: { card: "summary_large_image", title: name, description, images: [site.ogImage] },
    robots: {
      index: true,
      follow: true,
      googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 },
    },
    ...(verification ? { verification: { google: verification } } : {}),
  };
}

/** Per-page metadata: title, description, canonical, hreflang and OG for `path`. */
export async function pageMetadata(opts: {
  lang: Locale;
  path: string;
  title?: string;
  /** Full title without the "· Name" template (e.g. for the homepage). */
  absoluteTitle?: string;
  description?: string;
  image?: string | null;
  imageAlt?: string;
  ogType?: "website" | "music.album" | "music.song" | "profile";
  /** Set when the page supplies its own opengraph-image route. */
  ownImage?: boolean;
}): Promise<Metadata> {
  const base = await baseSiteMetadata(opts.lang);
  const site = await getSite(opts.lang);
  const url = localePath(opts.lang, opts.path);
  const title = opts.absoluteTitle ?? opts.title ?? site.name;
  // Shared links show only og:title, so subpages carry the brand there too.
  const shareTitle = opts.absoluteTitle || !opts.title ? title : `${opts.title} · ${site.name}`;
  const description = (opts.description || (base.description as string)).slice(0, 200).trim();
  const images = opts.ownImage ? undefined : [{ url: opts.image || site.ogImage, alt: opts.imageAlt ?? title }];
  // A route with its own opengraph-image file must not inherit the profile image.
  const { images: _ogImages, ...ogBase } = (base.openGraph ?? {}) as Record<string, unknown>;
  const { images: _twImages, ...twBase } = (base.twitter ?? {}) as Record<string, unknown>;
  void _ogImages; void _twImages;
  return {
    ...base,
    ...(opts.absoluteTitle ? { title: { absolute: opts.absoluteTitle } } : opts.title ? { title: opts.title } : {}),
    description,
    alternates: { canonical: url, languages: languageAlternates(opts.path) },
    openGraph: {
      ...ogBase,
      type: (opts.ogType === "music.album" || opts.ogType === "music.song" ? "music.album" : "website") as "website",
      title: shareTitle,
      description,
      url,
      ...(images ? { images } : {}),
    },
    twitter: { ...twBase, card: "summary_large_image", title: shareTitle, description, ...(images ? { images: images.map((i) => i.url) } : {}) },
  };
}
