import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { pageMetadata } from "@/lib/seo";
import { getSite } from "@/lib/site";
import { getReleases } from "@/lib/music";
import { breadcrumbLd, discographyLd } from "@/lib/structured-data";
import { JsonLd } from "@/components/seo/JsonLd";
import { Discography } from "@/components/home/Discography";
import { toSummary } from "@/components/music/summary";
import { SiteFooter } from "@/components/site/SiteFooter";
import { FitTitle } from "@/components/site/FitTitle";

export const revalidate = 3600;

export async function generateMetadata({ params }: PageProps<"/[lang]/music">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const [site, releases] = await Promise.all([getSite(lang), getReleases(lang)]);
  const dict = getDictionary(lang);
  const titles = releases.slice(0, 5).map((r) => r.title).join(", ");
  return pageMetadata({
    lang,
    path: "/music",
    title: `${dict.sections.discography}`,
    description: `${site.name} – ${dict.sections.discography}${titles ? `: ${titles}` : ""}.`,
  });
}

export default async function MusicPage({ params }: PageProps<"/[lang]/music">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const dict = getDictionary(lang);
  const [site, releases] = await Promise.all([getSite(lang), getReleases(lang)]);
  return (
    <main className="sk-wrap sk-subpage">
      <JsonLd data={[discographyLd(releases, site.name, lang), breadcrumbLd([{ name: site.name, path: "/" }, { name: dict.sections.discography, path: "/music" }], lang)]} />
      <header className="sk-page-head">
        <p className="sk-eyebrow">{site.name}</p>
        <FitTitle as="h1" className="sk-h1" text={dict.sections.discography} min={24} max={69} />
      </header>
      {releases.length ? (
        <Discography
          releases={releases.map((r) => toSummary(r, lang, dict))}
          filters={(["ALL", "SINGLE", "EP", "ALBUM", "MIXTAPE"] as const).map((k) => ({ key: k, label: dict.types[k] }))}
          playLabel={dict.release.playTrack}
        />
      ) : (
        <p className="sk-meta">{dict.hero.noMusic}</p>
      )}
      <SiteFooter lang={lang} name={site.name} social={site.social} dict={dict} />
    </main>
  );
}
