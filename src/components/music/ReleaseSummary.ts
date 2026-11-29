import type { PlayerTrack } from "@/components/player/types";

/** Serializable release card data for client components. */
export type ReleaseSummary = {
  slug: string;
  href: string;
  title: string;
  type: string;
  typeLabel: string;
  year: number;
  coverUrl: string | null;
  accent: string;
  queue: PlayerTrack[];
};
