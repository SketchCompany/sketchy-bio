import { z } from "zod";

export const HOME_SECTION_KEYS = ["latest", "discography", "videos", "lab", "about", "links"] as const;
export type FixedSectionKey = (typeof HOME_SECTION_KEYS)[number];
/** A fixed section, or a custom HomeBlock as `block:<id>`. */
export type HomeSectionKey = FixedSectionKey | `block:${string}`;

export const HOME_SECTION_LABELS: Record<FixedSectionKey, string> = {
  latest: "Neuestes Release",
  discography: "Diskografie",
  videos: "Videos",
  lab: "Lab / Sketchbook",
  about: "Über mich",
  links: "Links & Socials",
};

const BLOCK = /^block:[a-z0-9]{8,40}$/i;
export const blockKey = (id: string) => `block:${id}` as const;
export const blockIdOf = (key: string) => (BLOCK.test(key) ? key.slice(6) : null);
export const isFixedKey = (key: string): key is FixedSectionKey => (HOME_SECTION_KEYS as readonly string[]).includes(key);

const keySchema = z.string().refine((k) => isFixedKey(k) || BLOCK.test(k)) as unknown as z.ZodType<HomeSectionKey>;
export const homeSectionsSchema = z.array(z.object({ key: keySchema, enabled: z.boolean() })).max(200);
export type HomeSections = { key: HomeSectionKey; enabled: boolean }[];

/**
 * Stored order/visibility merged with what exists: duplicates, unknown keys and
 * deleted blocks dropped; new fixed sections and new blocks appended (enabled).
 */
export function resolveHomeSections(stored: unknown, blockIds: string[] = []): HomeSections {
  const parsed = homeSectionsSchema.safeParse(stored);
  const raw = parsed.success ? parsed.data : [];
  const blocks = new Set(blockIds);
  const seen = new Set<string>();
  const list: HomeSections = [];
  for (const s of raw) {
    if (seen.has(s.key)) continue;
    const id = blockIdOf(s.key);
    if (id && !blocks.has(id)) continue;
    seen.add(s.key);
    list.push(s);
  }
  for (const key of HOME_SECTION_KEYS) if (!seen.has(key)) list.push({ key, enabled: true });
  for (const id of blockIds) if (!seen.has(blockKey(id))) list.push({ key: blockKey(id), enabled: true });
  return list;
}
