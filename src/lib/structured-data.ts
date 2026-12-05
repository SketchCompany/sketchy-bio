import type { Release, Track, Video } from "@prisma/client";
import { absUrl } from "@/lib/seo";
import { localePath, type Locale } from "@/i18n/config";
import { releaseLinks } from "@/lib/music";
import { youtubeId } from "@/lib/embeds";
import type { SocialLink } from "@/lib/site";

const isoDuration = (s: number | null) => (s ? `PT${Math.floor(s / 60)}M${s % 60}S` : undefined);

export function artistId() {
  return `${absUrl("/")}#artist`;
}

/**
 * Links that point at a single release/track/playlist rather than the artist.
 * They belong on the release's MusicAlbum, not in the artist's `sameAs`.
 */
const NON_PROFILE = /\/(album|albums|track|playlist|sets|watch)\b|[?&](list|v)=/i;

/** Drop share-tracking params (?si=…) so sameAs stays a stable identifier. */
function cleanProfileUrl(u: string): string {
  try {
    const url = new URL(u);
    for (const k of ["si", "utm_source", "utm_medium", "utm_campaign", "igsh"]) url.searchParams.delete(k);
    return url.toString().replace(/\?$/, "");
  } catch {
    return u;
  }
}

export function artistProfileUrls(social: SocialLink[]): string[] {
  const urls = social
    .map((s) => s.url)
    .filter((u) => /^https?:\/\//.test(u) && !NON_PROFILE.test(u))
    .map(cleanProfileUrl);
  return Array.from(new Set(urls));
}

export function artistLd(o: {
  name: string;
  description: string;
  image: string;
  social: SocialLink[];
  lang: Locale;
  genres?: string[];
  location?: string;
  alternateNames?: string[];
}) {
  return {
    "@context": "https://schema.org",
    "@type": "MusicGroup",
    "@id": artistId(),
    name: o.name,
    alternateName: o.alternateNames?.length ? o.alternateNames : undefined,
    description: o.description || undefined,
    url: absUrl(localePath(o.lang, "/")),
    image: absUrl(o.image),
    genre: o.genres?.length ? o.genres : undefined,
    foundingLocation: o.location ? { "@type": "Place", name: o.location } : undefined,
    sameAs: artistProfileUrls(o.social),
  };
}

export function websiteLd(name: string, lang: Locale) {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name,
    // Fallback Google may use as the site name if it doesn't accept `name`.
    alternateName: ["Sketchy Artist"],
    url: absUrl(localePath(lang, "/")),
    inLanguage: lang,
    publisher: { "@id": artistId() },
  };
}

const ALBUM_TYPE: Record<string, string> = { SINGLE: "SingleRelease", EP: "EPRelease", ALBUM: "AlbumRelease", MIXTAPE: "AlbumRelease" };

export function releaseLd(r: Release & { tracks: Track[] }, artistName: string, lang: Locale) {
  const url = absUrl(localePath(lang, `/music/${r.slug}`));
  return {
    "@context": "https://schema.org",
    "@type": "MusicAlbum",
    "@id": `${url}#release`,
    name: r.title,
    url,
    image: r.coverUrl ? absUrl(r.coverUrl) : undefined,
    datePublished: r.releaseDate.toISOString().slice(0, 10),
    albumReleaseType: `https://schema.org/${ALBUM_TYPE[r.type] ?? "AlbumRelease"}`,
    albumProductionType: "https://schema.org/StudioAlbum",
    description: r.description ? r.description.replace(/[#*_>`]/g, "").slice(0, 300) : undefined,
    byArtist: { "@type": "MusicGroup", "@id": artistId(), name: artistName },
    numTracks: r.tracks.length,
    sameAs: releaseLinks(r).map((l) => l.url),
    track: {
      "@type": "ItemList",
      numberOfItems: r.tracks.length,
      itemListElement: r.tracks.map((t, i) => ({
        "@type": "ListItem",
        position: i + 1,
        item: {
          "@type": "MusicRecording",
          name: t.title,
          duration: isoDuration(t.durationSec),
          isrcCode: t.isrc || undefined,
          byArtist: { "@id": artistId() },
          inAlbum: { "@id": `${url}#release` },
        },
      })),
    },
  };
}

export function breadcrumbLd(items: { name: string; path: string }[], lang: Locale) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: absUrl(localePath(lang, it.path)) })),
  };
}

export function videoLd(v: Video & { createdAt: Date }, artistName: string) {
  const id = youtubeId(v.youtubeUrl);
  if (!id) return null;
  return {
    "@context": "https://schema.org",
    "@type": "VideoObject",
    name: v.title || artistName,
    description: v.title || artistName,
    thumbnailUrl: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
    uploadDate: v.createdAt.toISOString(),
    embedUrl: `https://www.youtube-nocookie.com/embed/${id}`,
    contentUrl: `https://www.youtube.com/watch?v=${id}`,
  };
}

export function discographyLd(rs: Release[], name: string, lang: Locale) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `${name} – Discography`,
    itemListElement: rs.map((r, i) => ({ "@type": "ListItem", position: i + 1, url: absUrl(localePath(lang, `/music/${r.slug}`)), name: r.title })),
  };
}
