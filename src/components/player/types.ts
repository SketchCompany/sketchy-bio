export type PlayerTrack = {
  id: string;
  title: string;
  number: number;
  durationSec: number | null;
  release: { slug: string; title: string; coverUrl: string | null; accent: string; type: string; trackCount: number };
};

/**
 * The release title to show next to a track, or null when it would only repeat
 * the track title (a one-song release named like its song, i.e. most singles).
 */
export function releaseSuffix(t: PlayerTrack): string | null {
  const same = t.title.trim().localeCompare(t.release.title.trim(), undefined, { sensitivity: "base" }) === 0;
  return t.release.trackCount <= 1 && same ? null : t.release.title;
}
