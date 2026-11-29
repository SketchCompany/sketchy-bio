import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";
import { absUrl, languageAlternates } from "@/lib/seo";
import { localePath, LOCALES } from "@/i18n/config";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [releases, profile] = await Promise.all([
    prisma.release.findMany({ where: { isPublished: true }, select: { slug: true, updatedAt: true, coverUrl: true }, orderBy: { releaseDate: "desc" } }),
    prisma.profile.findFirst({ select: { updatedAt: true } }),
  ]);
  const latest = releases.reduce((d, r) => (r.updatedAt > d ? r.updatedAt : d), profile?.updatedAt ?? new Date(0));

  const entry = (path: string, lastModified: Date, priority: number, changeFrequency: "weekly" | "monthly" | "yearly", images?: string[]) =>
    LOCALES.map((lang) => ({
      url: absUrl(localePath(lang, path)),
      lastModified,
      changeFrequency,
      priority: lang === "de" ? priority : Math.max(0.1, priority - 0.1),
      alternates: { languages: Object.fromEntries(Object.entries(languageAlternates(path)).map(([k, v]) => [k, absUrl(v)])) },
      ...(images?.length ? { images: images.map(absUrl) } : {}),
    }));

  return [
    ...entry("/", latest, 1, "weekly"),
    ...entry("/music", latest, 0.9, "weekly"),
    ...releases.flatMap((r) => entry(`/music/${r.slug}`, r.updatedAt, 0.8, "monthly", r.coverUrl ? [r.coverUrl] : undefined)),
    ...entry("/lab", latest, 0.5, "monthly"),
    ...entry("/bio", latest, 0.6, "weekly"),
    ...["/impressum", "/datenschutz", "/agb"].map((p) => ({ url: absUrl(p), lastModified: profile?.updatedAt ?? new Date(), changeFrequency: "yearly" as const, priority: 0.2 })),
  ];
}
