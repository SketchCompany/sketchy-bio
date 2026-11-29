import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { languageAlternates } from "@/lib/seo";
import { localePath, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { LegalView } from "./LegalView";

export async function legalMetadata(slug: string, lang: Locale): Promise<Metadata> {
  const page = await prisma.legalPage.findUnique({ where: { slug } });
  return {
    title: page?.title ?? "Rechtliches",
    // The text exists only in German, so the English URL points search engines at it.
    alternates: { canonical: localePath("de", `/${slug}`), languages: languageAlternates(`/${slug}`) },
    ...(lang !== "de" ? { robots: { index: false, follow: true } } : {}),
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
