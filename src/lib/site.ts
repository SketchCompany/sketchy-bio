import "server-only";
import { cache } from "react";
import { prisma } from "@/lib/prisma";
import type { Locale } from "@/i18n/config";
import { loc } from "@/lib/i18n";

export type SocialLink = { label: string; url: string; icon?: string };

/** The singleton profile, deduplicated per request. */
export const getProfile = cache(async () => prisma.profile.findFirst());

/** Localised profile texts with fallbacks, for layout/pages/SEO. */
export const getSite = cache(async (lang: Locale) => {
  const p = await getProfile();
  const name = p?.artistName?.trim() || "Sketchy";
  const t = (f: "bio" | "homeAbout" | "tagline" | "heroKicker" | "topLeft" | "topRight") =>
    (p ? String(loc(p, f, lang) ?? "") : "").trim();
  const social = (Array.isArray(p?.socialLinks) ? (p!.socialLinks as SocialLink[]) : []).filter((s) => s?.url);
  return {
    profile: p,
    name,
    bio: t("bio"),
    homeAbout: t("homeAbout"),
    tagline: t("tagline"),
    heroKicker: t("heroKicker"),
    topLeft: t("topLeft"),
    topRight: t("topRight"),
    social,
    genres: list(p?.genres),
    location: p?.location?.trim() ?? "",
    alternateNames: list(p?.alternateNames),
    // The bundled logo has a black box behind it; on the site use its transparent cut-out
    // (scripts/logo-alpha.mjs). Social previews keep the black original (ogImage below).
    logoUrl: displayLogo(p?.logoUrl?.trim() || null),
    ogImage: p?.ogImageUrl?.trim() || p?.logoUrl?.trim() || "/sketchy-logo.png",
  };
});

/** "a, b ,c" → ["a","b","c"] */
function list(v: string | null | undefined): string[] {
  return (v ?? "").split(",").map((x) => x.trim()).filter(Boolean);
}

const BUNDLED_LOGO = "/sketchy-logo.png";
/** Transparent cut-out of the bundled logo (same artwork, no black rectangle). */
export const LOGO_MARK = "/sketchy-logo-mark.png";
function displayLogo(url: string | null): string | null {
  return url === BUNDLED_LOGO ? LOGO_MARK : url;
}
