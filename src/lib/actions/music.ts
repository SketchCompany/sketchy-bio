"use server";

import { revalidatePath } from "next/cache";
import { rm } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { uploadDir } from "@/lib/paths";
import { homeSectionsSchema } from "@/lib/home-sections";
import { translateDeToEn, translationEnabled } from "@/lib/translate";
import { isTrackId, trackDir } from "@/lib/audio/storage";
import { enqueueTranscode, findSource } from "@/lib/audio/transcode";

async function requireAuth() {
  const session = await auth();
  if (!session?.user) throw new Error("Unauthorized");
}

function refresh() {
  revalidatePath("/", "layout");
  revalidatePath("/admin/dashboard");
}

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const url = z.string().trim().max(2000);

// ─── Translation ─────────────────────────────────────────────────────────────

export async function canTranslate() {
  await requireAuth();
  return translationEnabled();
}

/** German → English for a batch of fields. Empty inputs come back empty. */
export async function translateTexts(texts: string[]) {
  await requireAuth();
  const input = z.array(z.string().max(20000)).max(60).parse(texts);
  return translateDeToEn(input);
}

// ─── Releases ────────────────────────────────────────────────────────────────

function slugify(s: string) {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/ß/g, "ss")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "release";
}

const releaseSchema = z.object({
  title: z.string().trim().min(1).max(160),
  slug: z.string().trim().max(80).optional(),
  type: z.enum(["SINGLE", "EP", "ALBUM", "MIXTAPE"]),
  releaseDate: z.coerce.date(),
  coverUrl: url.nullish(),
  accent: hex,
  description: z.string().max(20000),
  credits: z.string().max(10000),
  links: z.array(z.object({ platform: z.string().trim().max(60), url: url.min(1) })).max(30),
  presaveUrl: url.nullish(),
  isPublished: z.boolean(),
  isFeatured: z.boolean(),
  en: z.object({ title: z.string().max(160).optional(), description: z.string().max(20000).optional(), credits: z.string().max(10000).optional() }).optional(),
});

async function uniqueSlug(base: string, exceptId?: string) {
  let slug = slugify(base);
  for (let i = 2; ; i++) {
    const hit = await prisma.release.findUnique({ where: { slug }, select: { id: true } });
    if (!hit || hit.id === exceptId) return slug;
    slug = `${slugify(base)}-${i}`;
  }
}

export async function saveRelease(id: string | null, input: unknown) {
  await requireAuth();
  const d = releaseSchema.parse(input);
  const slug = await uniqueSlug(d.slug || d.title, id ?? undefined);
  const data = { ...d, slug, coverUrl: d.coverUrl || null, presaveUrl: d.presaveUrl || null };
  // Only one release can be "featured" on the homepage.
  if (d.isFeatured) await prisma.release.updateMany({ where: { isFeatured: true, ...(id ? { NOT: { id } } : {}) }, data: { isFeatured: false } });
  const r = id ? await prisma.release.update({ where: { id }, data }) : await prisma.release.create({ data });
  refresh();
  return { id: r.id, slug: r.slug };
}

export async function deleteRelease(id: string) {
  await requireAuth();
  const tracks = await prisma.track.findMany({ where: { releaseId: id }, select: { id: true } });
  await prisma.release.delete({ where: { id } });
  for (const t of tracks) await rm(trackDir(t.id), { recursive: true, force: true }).catch(() => {});
  refresh();
}

/** Suggest an accent colour from an uploaded cover (dominant colour, lifted for a dark UI). */
export async function coverAccent(coverUrl: string) {
  await requireAuth();
  if (!coverUrl.startsWith("/uploads/")) return null;
  const abs = uploadDir();
  try {
    const { dominant } = await sharp(path.join(abs, path.basename(coverUrl))).stats();
    let { r, g, b } = dominant;
    const max = Math.max(r, g, b);
    // Very dark covers would give an invisible accent; brighten them.
    if (max < 110) { const k = 150 / Math.max(1, max); r = Math.min(255, r * k); g = Math.min(255, g * k); b = Math.min(255, b * k); }
    return `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
  } catch {
    return null;
  }
}

// ─── Tracks ──────────────────────────────────────────────────────────────────

const trackSchema = z.object({
  title: z.string().trim().min(1).max(160),
  number: z.number().int().min(1).max(999),
  lyrics: z.string().max(20000).nullish(),
  isrc: z.string().trim().max(15).nullish(),
  en: z.object({ title: z.string().max(160).optional(), lyrics: z.string().max(20000).optional() }).optional(),
});

export async function createTrack(releaseId: string, title: string) {
  await requireAuth();
  const max = await prisma.track.aggregate({ where: { releaseId }, _max: { number: true } });
  const t = await prisma.track.create({ data: { releaseId, title: title.trim() || "Neuer Titel", number: (max._max.number ?? 0) + 1 } });
  refresh();
  return t.id;
}

export async function saveTrack(id: string, input: unknown) {
  await requireAuth();
  const d = trackSchema.parse(input);
  await prisma.track.update({ where: { id }, data: { ...d, lyrics: d.lyrics || null, isrc: d.isrc || null } });
  refresh();
}

export async function deleteTrack(id: string) {
  await requireAuth();
  await prisma.track.delete({ where: { id } });
  if (isTrackId(id)) await rm(trackDir(id), { recursive: true, force: true }).catch(() => {});
  refresh();
}

/** Re-run the HLS encode (e.g. after a failed or interrupted job). */
export async function reprocessTrack(id: string) {
  await requireAuth();
  if (!isTrackId(id) || !(await findSource(id))) throw new Error("Keine Audiodatei hochgeladen");
  await prisma.track.update({ where: { id }, data: { audioStatus: "PROCESSING", audioError: null } });
  void enqueueTranscode(id).then(refresh);
  refresh();
}

export async function trackStatuses(ids: string[]) {
  await requireAuth();
  const ts = await prisma.track.findMany({ where: { id: { in: ids.slice(0, 200) } }, select: { id: true, audioStatus: true, audioError: true, durationSec: true } });
  return ts;
}

// ─── Homepage ────────────────────────────────────────────────────────────────

export async function saveHome(input: unknown) {
  await requireAuth();
  const d = z.object({
    sections: homeSectionsSchema,
    hero: z.array(z.string()).max(200),
    about: z.string().max(20000),
    aboutEn: z.string().max(20000),
  }).parse(input);
  const profile = await prisma.profile.findFirst({ select: { id: true, en: true } });
  if (!profile) throw new Error("Kein Profil vorhanden");
  const en = { ...(profile.en && typeof profile.en === "object" ? (profile.en as Record<string, unknown>) : {}), homeAbout: d.aboutEn };
  await prisma.$transaction([
    prisma.profile.update({ where: { id: profile.id }, data: { homeSections: d.sections, homeAbout: d.about, en } }),
    prisma.track.updateMany({ where: { inHero: true }, data: { inHero: false } }),
    ...d.hero.map((id, i) => prisma.track.update({ where: { id }, data: { inHero: true, heroOrder: i } })),
  ]);
  refresh();
}

const homeBlockSchema = z.object({
  title: z.string().trim().max(200),
  body: z.string().max(20000),
  imageUrl: url.nullish(),
  buttonLabel: z.string().trim().max(80),
  buttonUrl: url.nullish(),
  en: z.object({
    title: z.string().max(200).optional(),
    body: z.string().max(20000).optional(),
    buttonLabel: z.string().max(80).optional(),
  }).optional(),
});

/** Create or update a custom homepage section; returns its id. */
export async function saveHomeBlock(id: string | null, input: unknown) {
  await requireAuth();
  const d = homeBlockSchema.parse(input);
  const data = { ...d, imageUrl: d.imageUrl || null, buttonUrl: d.buttonUrl || null };
  const block = id
    ? await prisma.homeBlock.update({ where: { id }, data })
    : await prisma.homeBlock.create({ data });
  refresh();
  return block.id;
}

export async function deleteHomeBlock(id: string) {
  await requireAuth();
  await prisma.homeBlock.delete({ where: { id } });
  refresh();
}

// ─── Videos ──────────────────────────────────────────────────────────────────

const videoSchema = z.object({
  youtubeUrl: url.min(1),
  title: z.string().max(200),
  releaseId: z.string().nullish(),
  isActive: z.boolean(),
  en: z.object({ title: z.string().max(200).optional() }).optional(),
});

export async function saveVideo(id: string | null, input: unknown) {
  await requireAuth();
  const d = videoSchema.parse(input);
  const data = { ...d, releaseId: d.releaseId || null };
  if (id) await prisma.video.update({ where: { id }, data });
  else {
    const max = await prisma.video.aggregate({ _max: { order: true } });
    await prisma.video.create({ data: { ...data, order: (max._max.order ?? -1) + 1 } });
  }
  refresh();
}

export async function deleteVideo(id: string) {
  await requireAuth();
  await prisma.video.delete({ where: { id } });
  refresh();
}

export async function reorder(model: "video" | "lab", ids: string[]) {
  await requireAuth();
  const list = z.array(z.string()).max(500).parse(ids);
  await prisma.$transaction(
    list.map((id, order) =>
      model === "video" ? prisma.video.update({ where: { id }, data: { order } }) : prisma.labItem.update({ where: { id }, data: { order } }),
    ),
  );
  refresh();
}

// ─── Lab ─────────────────────────────────────────────────────────────────────

const labSchema = z.object({
  kind: z.enum(["NOTE", "IMAGE", "SNIPPET"]),
  title: z.string().max(120),
  text: z.string().max(1200).nullish(),
  mediaUrl: url.nullish(),
  trackId: z.string().nullish(),
  x: z.number().min(0).max(95),
  y: z.number().min(0).max(95),
  rotation: z.number().min(-25).max(25),
  color: z.enum(["pink", "violet", "edge", "paper", "ink"]),
  isActive: z.boolean(),
  en: z.object({ title: z.string().max(120).optional(), text: z.string().max(1200).optional() }).optional(),
});

export async function saveLabItem(id: string | null, input: unknown) {
  await requireAuth();
  const d = labSchema.parse(input);
  const data = { ...d, text: d.text || null, mediaUrl: d.mediaUrl || null, trackId: d.trackId || null };
  if (id) await prisma.labItem.update({ where: { id }, data });
  else {
    const max = await prisma.labItem.aggregate({ _max: { order: true } });
    await prisma.labItem.create({ data: { ...data, order: (max._max.order ?? -1) + 1 } });
  }
  refresh();
}

export async function moveLabItems(items: { id: string; x: number; y: number }[]) {
  await requireAuth();
  const list = z.array(z.object({ id: z.string(), x: z.number().min(0).max(95), y: z.number().min(0).max(95) })).max(200).parse(items);
  await prisma.$transaction(list.map((it) => prisma.labItem.update({ where: { id: it.id }, data: { x: it.x, y: it.y } })));
  refresh();
}

export async function deleteLabItem(id: string) {
  await requireAuth();
  await prisma.labItem.delete({ where: { id } });
  refresh();
}
