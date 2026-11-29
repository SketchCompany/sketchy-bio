import { z } from "zod";

export const HOME_SECTION_KEYS = ["latest", "discography", "videos", "lab", "about", "links"] as const;
export type HomeSectionKey = (typeof HOME_SECTION_KEYS)[number];

export const HOME_SECTION_LABELS: Record<HomeSectionKey, string> = {
  latest: "Neuestes Release",
  discography: "Diskografie",
  videos: "Videos",
  lab: "Lab / Sketchbook",
  about: "Über mich",
  links: "Links & Socials",
};

export const homeSectionsSchema = z.array(z.object({ key: z.enum(HOME_SECTION_KEYS), enabled: z.boolean() }));
export type HomeSections = z.infer<typeof homeSectionsSchema>;

/** Stored order/visibility merged with defaults: unknown keys dropped, new keys appended. */
export function resolveHomeSections(stored: unknown): HomeSections {
  const parsed = homeSectionsSchema.safeParse(stored);
  const list = parsed.success ? parsed.data : [];
  const seen = new Set(list.map((s) => s.key));
  return [...list.filter((s, i) => list.findIndex((x) => x.key === s.key) === i), ...HOME_SECTION_KEYS.filter((k) => !seen.has(k)).map((key) => ({ key, enabled: true }))];
}
