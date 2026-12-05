import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { localePath, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { LegalView } from "./LegalView";

export async function legalMetadata(slug: string, lang: Locale): Promise<Metadata> {
  const page = await prisma.legalPage.findUnique({ where: { slug } });
  return {
    title: page?.title ?? "Rechtliches",
    // The text exists only in German, so the English URL points search engines at it.
    // No hreflang: the /en copy is noindex and canonicalised to German, so there is no pair.
    alternates: { canonical: localePath("de", `/${slug}`) },
    // Only the Impressum is worth a search result; the English copies never are.
    ...(lang !== "de" || slug !== "impressum" ? { robots: { index: false, follow: true } } : {}),
  };
}

/** Shared async server component: loads a legal page by slug and renders it. */
export async function LegalPageRoute({ slug, lang }: { slug: string; lang: Locale }) {
  const page = await prisma.legalPage.findUnique({ where: { slug } });
  if (!page) notFound();
  const dict = getDictionary(lang);
  return (
    <LegalView
      title={page.title}
      content={page.content}
      notice={dict.legal.germanOnly}
      backHref={localePath(lang, "/")}
      backLabel={dict.legal.back}
      lang="de"
    />
  );
}
