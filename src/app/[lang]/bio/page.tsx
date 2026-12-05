import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { pageMetadata } from "@/lib/seo";
import { getSite } from "@/lib/site";
import { getDictionary } from "@/i18n/dictionaries";
import { BioPage } from "@/components/bio/BioPage";

export const revalidate = 3600;

export async function generateMetadata({ params }: PageProps<"/[lang]/bio">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const site = await getSite(lang);
  return pageMetadata({ lang, path: "/bio", title: getDictionary(lang).meta.bio, description: `${site.name}: ${site.tagline || site.bio}`.slice(0, 180) });
}

export default async function Page({ params }: PageProps<"/[lang]/bio">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  return <BioPage lang={lang} />;
}
