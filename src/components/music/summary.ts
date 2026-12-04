import "server-only";
import { localePath, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { toPlayerTrack, type ReleaseWithTracks } from "@/lib/music";
import type { ReleaseSummary } from "./ReleaseSummary";

export function streamableQueue(r: ReleaseWithTracks, lang: Locale) {
  return r.tracks.filter((t) => t.audioStatus === "READY").map((t) => toPlayerTrack(t, r, lang, r.tracks.length));
}

export function toSummary(r: ReleaseWithTracks, lang: Locale, dict: Dictionary): ReleaseSummary {
  return {
    slug: r.slug,
    href: localePath(lang, `/music/${r.slug}`),
    title: r.title,
    type: r.type,
    typeLabel: dict.types[r.type],
    year: r.releaseDate.getFullYear(),
    coverUrl: r.coverUrl,
    accent: r.accent,
    queue: streamableQueue(r, lang),
  };
}
