"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { themeSchema } from "@/lib/theme";
import { tileStyleSchema } from "@/lib/tile-style";
import { tickerSchema } from "@/lib/homepage";
import { checkFrameable, type FrameStatus } from "@/lib/embed-check";
import { embedSrc } from "@/lib/embeds";

async function requireAuth() {
  const session = await auth();
  if (!session?.user) throw new Error("Unauthorized");
}

// Every public page (both locales) reads the profile, so refresh the whole site.
function revalidate() {
  revalidatePath("/", "layout");
  revalidatePath("/admin/dashboard");
}

const TILE_TYPES = [
  "LINK", "TEXT", "HEADER", "IMAGE", "VIDEO",
  "SPOTIFY", "APPLE_MUSIC", "SOUNDCLOUD", "YOUTUBE", "EMBED",
] as const;

// Content fields only. Grid position (x/y) is owned by drag + saveLayout, never
// touched here. No `.default()`s: on a partial update, missing keys must be left
// untouched, not reset (a stray x/y default was moving tiles to 0,0 on edit).
const tileContent = z.object({
  title: z.string().max(120),
  type: z.enum(TILE_TYPES),
  url: z.string().trim().max(2000).nullish(),
  content: z.string().max(4000).nullish(),
  en: z.object({ title: z.string().max(120).optional(), content: z.string().max(4000).optional(), tag: z.string().max(60).optional() }).optional(),
  mediaUrl: z.string().max(2000).nullish(),
  tag: z.string().max(60).nullish(),
  style: tileStyleSchema.optional(),
  w: z.number().int().min(1).max(4),
  h: z.number().int().min(1).max(4),
  isActive: z.boolean(),
});

const EMBED_TILE_TYPES = new Set(["SPOTIFY", "APPLE_MUSIC", "SOUNDCLOUD", "YOUTUBE", "EMBED"]);

/**
 * For embed tiles, ask the remote site whether it may be framed and record the
 * answer on the tile's style, so the public page can fall back to a link card.
 */
async function withFrameCheck<T extends { type?: string; url?: string | null; style?: z.infer<typeof tileStyleSchema> }>(
  data: T,
  current?: { type: string; url: string | null; style: unknown },
): Promise<{ data: T; frame: FrameStatus | null }> {
  const type = data.type ?? current?.type;
  const url = data.url !== undefined ? data.url : current?.url ?? null;
  if (!type || !EMBED_TILE_TYPES.has(type)) return { data, frame: null };
  const src = embedSrc(type as Parameters<typeof embedSrc>[0], url ?? null);
  const frame = src ? await checkFrameable(src) : "unknown";
  const base = data.style ?? tileStyleSchema.safeParse(current?.style ?? {}).data ?? {};
  return { data: { ...data, style: { ...base, embed: frame } }, frame };
}

export async function createTile(input: unknown) {
  await requireAuth();
  const { data, frame } = await withFrameCheck(tileContent.parse(input));
  const [agg, all] = await Promise.all([
    prisma.bentoGridItem.aggregate({ _max: { order: true } }),
    prisma.bentoGridItem.findMany({ select: { y: true, h: true } }),
  ]);
  // Drop the new tile in a fresh row below everything else so it never overlaps.
  const nextY = all.reduce((m, t) => Math.max(m, t.y + t.h), 0);
  const tile = await prisma.bentoGridItem.create({
    data: { ...data, x: 0, y: nextY, order: (agg._max.order ?? -1) + 1 },
  });
  revalidate();
  return { id: tile.id, frame };
}

export async function updateTile(id: string, input: unknown) {
  await requireAuth();
  const current = await prisma.bentoGridItem.findUniqueOrThrow({
    where: { id },
    select: { type: true, url: true, style: true },
  });
  const { data, frame } = await withFrameCheck(tileContent.partial().parse(input), current);
  await prisma.bentoGridItem.update({ where: { id }, data });
  revalidate();
  return { frame };
}

export async function deleteTile(id: string) {
  await requireAuth();
  await prisma.bentoGridItem.delete({ where: { id } });
  revalidate();
}

export async function toggleTile(id: string, isActive: boolean) {
  await requireAuth();
  await prisma.bentoGridItem.update({ where: { id }, data: { isActive } });
  revalidate();
}

const layoutSchema = z.array(
  z.object({
    id: z.string(),
    x: z.number().int().min(0),
    y: z.number().int().min(0),
    w: z.number().int().min(1).max(4),
    h: z.number().int().min(1).max(4),
  }),
);

/** Persist grid positions (and derive `order` from reading order top-left → bottom-right). */
export async function saveLayout(input: unknown) {
  await requireAuth();
  const items = layoutSchema.parse(input);
  const ordered = [...items].sort((a, b) => a.y - b.y || a.x - b.x);
  await prisma.$transaction(
    ordered.map((it, i) =>
      prisma.bentoGridItem.update({
        where: { id: it.id },
        data: { x: it.x, y: it.y, w: it.w, h: it.h, order: i },
      }),
    ),
  );
  revalidate();
}

const socialSchema = z.array(
  z.object({
    label: z.string().min(1).max(60),
    url: z.string().trim().min(1).max(2000),
    icon: z.string().max(40).optional(),
  }),
);

const profileSchema = z.object({
  artistName: z.string().min(1).max(120),
  heroKicker: z.string().max(120).default(""),
  tagline: z.string().max(300).default(""),
  bio: z.string().max(2000).default(""),
  avatarUrl: z.string().max(2000).optional().nullable(),
  logoUrl: z.string().max(2000).optional().nullable(),
  ogImageUrl: z.string().max(2000).optional().nullable(),
  topLeft: z.string().max(120).default("Self-hosted"),
  topRight: z.string().max(120).default("Transmission 001"),
  ticker: tickerSchema.default({ enabled: true, speedSec: 26, items: [] }),
  socialLinks: socialSchema.default([]),
  googleSiteVerification: z.string().trim().max(200).optional().nullable(),
  genres: z.string().trim().max(300).default(""),
  location: z.string().trim().max(120).default(""),
  alternateNames: z.string().trim().max(300).default(""),
  en: z
    .object({
      heroKicker: z.string().max(120).optional(),
      tagline: z.string().max(300).optional(),
      bio: z.string().max(2000).optional(),
      topLeft: z.string().max(120).optional(),
      topRight: z.string().max(120).optional(),
      tickerItems: z.array(z.string().max(140)).max(24).optional(),
    })
    .optional(),
});

export async function updateProfile(input: unknown) {
  await requireAuth();
  const data = profileSchema.parse(input);
  const existing = await prisma.profile.findFirst();
  if (existing) {
    // Merge `en`: other panels keep their own English texts there (e.g. homeAbout).
    const prevEn = existing.en && typeof existing.en === "object" ? (existing.en as Record<string, unknown>) : {};
    const en = data.en ? { ...prevEn, ...data.en } : undefined;
    await prisma.profile.update({ where: { id: existing.id }, data: { ...data, ...(en ? { en } : {}) } });
  } else {
    await prisma.profile.create({ data });
  }
  revalidate();
}

export async function updateTheme(input: unknown) {
  await requireAuth();
  const theme = themeSchema.parse(input);
  const existing = await prisma.profile.findFirst();
  if (!existing) throw new Error("No profile to update");
  await prisma.profile.update({ where: { id: existing.id }, data: { theme } });
  revalidate();
}

const LEGAL_SLUGS = ["impressum", "datenschutz", "agb"] as const;

const legalSchema = z.object({
  title: z.string().min(1).max(200),
  content: z.string().max(60000),
});

export async function updateLegalPage(slug: string, input: unknown) {
  await requireAuth();
  const parsedSlug = z.enum(LEGAL_SLUGS).parse(slug);
  const data = legalSchema.parse(input);
  await prisma.legalPage.upsert({
    where: { slug: parsedSlug },
    update: data,
    create: { slug: parsedSlug, ...data },
  });
  revalidate();
}
