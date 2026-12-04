import "server-only";
import { cache } from "react";
import type { Release, Track, Video } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { loc, localize } from "@/lib/i18n";
import type { Locale } from "@/i18n/config";
import type { PlayerTrack } from "@/components/player/types";

export type ReleaseLink = { platform: string; url: string };

export function releaseLinks(r: Pick<Release, "links">): ReleaseLink[] {
  return Array.isArray(r.links)
    ? (r.links as ReleaseLink[]).filter((l) => l && typeof l.url === "string" && l.url.trim())
    : [];
}

const RELEASE_FIELDS = ["title", "description", "credits"] as const;
const TRACK_FIELDS = ["title", "lyrics"] as const;

export function toPlayerTrack(t: Track, r: Release, lang: Locale, trackCount: number): PlayerTrack {
  return {
    id: t.id,
    title: loc(t, "title", lang),
    number: t.number,
    durationSec: t.durationSec,
    release: { slug: r.slug, title: loc(r, "title", lang), coverUrl: r.coverUrl, accent: r.accent, type: r.type, trackCount },
  };
}

/** Tracks picked for the hero MP3 player, in admin order. Only streamable ones. */
export const getHeroQueue = cache(async (lang: Locale): Promise<PlayerTrack[]> => {
  const tracks = await prisma.track.findMany({
    where: { inHero: true, audioStatus: "READY", release: { isPublished: true } },
    orderBy: [{ heroOrder: "asc" }, { number: "asc" }],
    include: { release: { include: { _count: { select: { tracks: true } } } } },
  });
  if (tracks.length > 0) return tracks.map((t) => toPlayerTrack(t, t.release, lang, t.release._count.tracks));
  // Nothing picked yet: fall back to the newest release's streamable tracks.
  const latest = await prisma.release.findFirst({
    where: { isPublished: true, tracks: { some: { audioStatus: "READY" } } },
    orderBy: { releaseDate: "desc" },
    include: { tracks: { where: { audioStatus: "READY" }, orderBy: { number: "asc" } }, _count: { select: { tracks: true } } },
  });
  return latest ? latest.tracks.map((t) => toPlayerTrack(t, latest, lang, latest._count.tracks)) : [];
});

export type ReleaseWithTracks = Release & { tracks: Track[]; videos: Video[] };

export const getReleases = cache(async (lang: Locale) => {
  const rs = await prisma.release.findMany({
    where: { isPublished: true },
    orderBy: [{ releaseDate: "desc" }, { order: "asc" }],
    include: { tracks: { orderBy: { number: "asc" } }, videos: { where: { isActive: true }, orderBy: { order: "asc" } } },
  });
  return rs.map((r) => localizeRelease(r, lang));
});

export function localizeRelease(r: ReleaseWithTracks, lang: Locale): ReleaseWithTracks {
  return {
    ...localize(r, [...RELEASE_FIELDS], lang),
    tracks: r.tracks.map((t) => localize(t, [...TRACK_FIELDS], lang)),
    videos: r.videos.map((v) => localize(v, ["title"], lang)),
  };
}

export const getRelease = cache(async (slug: string, lang: Locale) => {
  const all = await getReleases(lang);
  const i = all.findIndex((r) => r.slug === slug);
  if (i < 0) return null;
  // Releases are sorted newest first: "next" is the newer one.
  return { release: all[i], newer: all[i - 1] ?? null, older: all[i + 1] ?? null };
});

/** The release shown in the "Latest release" section: featured first, else newest. */
export const getLatestRelease = cache(async (lang: Locale) => {
  const all = await getReleases(lang);
  return all.find((r) => r.isFeatured) ?? all[0] ?? null;
});

export const getVideos = cache(async (lang: Locale) => {
  const vs = await prisma.video.findMany({ where: { isActive: true }, orderBy: { order: "asc" } });
  return vs.map((v) => localize(v, ["title"], lang));
});

export const getHomeBlocks = cache(async (lang: Locale) => {
  const bs = await prisma.homeBlock.findMany({ orderBy: { createdAt: "asc" } });
  return bs.map((b) => localize(b, ["title", "body", "buttonLabel"], lang));
});

export const getLabItems = cache(async (lang: Locale) => {
  const items = await prisma.labItem.findMany({
    where: { isActive: true },
    orderBy: { order: "asc" },
    include: { track: { include: { release: { include: { _count: { select: { tracks: true } } } } } } },
  });
  return items.map((it) => ({
    ...localize(it, ["title", "text"], lang),
    playerTrack: it.track && it.track.audioStatus === "READY" ? toPlayerTrack(it.track, it.track.release, lang, it.track.release._count.tracks) : null,
  }));
});
