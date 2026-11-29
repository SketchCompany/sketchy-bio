export type PlayerTrack = {
  id: string;
  title: string;
  number: number;
  durationSec: number | null;
  release: { slug: string; title: string; coverUrl: string | null; accent: string; type: string };
};
