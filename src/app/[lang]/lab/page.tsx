import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { pageMetadata } from "@/lib/seo";
import { getSite } from "@/lib/site";
import { getLabItems } from "@/lib/music";
import { LabBoard } from "@/components/home/LabBoard";
import { SiteFooter } from "@/components/site/SiteFooter";
import { FitTitle } from "@/components/site/FitTitle";

export const revalidate = 3600;

export async function generateMetadata({ params }: PageProps<"/[lang]/lab">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const dict = getDictionary(lang);
  const site = await getSite(lang);
  return pageMetadata({ lang, path: "/lab", title: dict.lab.title, description: `${site.name} – ${dict.lab.intro}` });
}

export default async function LabPage({ params }: PageProps<"/[lang]/lab">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const dict = getDictionary(lang);
  const [site, items] = await Promise.all([getSite(lang), getLabItems(lang)]);
  return (
    <main className="sk-wrap sk-subpage">
      <header className="sk-page-head">
        <p className="sk-eyebrow">{site.name}</p>
        <FitTitle as="h1" className="sk-h1" text={dict.lab.title} min={24} max={69} />
        <p className="sk-meta">{dict.lab.intro}</p>
      </header>
      <LabBoard items={items} playLabel={dict.lab.play} dragHint={dict.lab.drag} />
      {/* Crawlable text of every fragment. */}
      <ul className="sr-only">
        {items.map((it) => <li key={it.id}>{[it.title, it.text].filter(Boolean).join(": ")}</li>)}
      </ul>
      <SiteFooter lang={lang} name={site.name} social={site.social} dict={dict} />
    </main>
  );
}
