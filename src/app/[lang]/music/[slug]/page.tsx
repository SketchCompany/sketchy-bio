import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import ReactMarkdown from "react-markdown";
import { FitTitle } from "@/components/site/FitTitle";
import { CoverMorph } from "@/components/site/CoverMorph";
import remarkGfm from "remark-gfm";
import { prisma } from "@/lib/prisma";
import { isLocale, localePath, LOCALES } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { pageMetadata } from "@/lib/seo";
import { getSite } from "@/lib/site";
import { getRelease, releaseLinks } from "@/lib/music";
import { formatDate, formatDuration } from "@/lib/i18n";
import { breadcrumbLd, releaseLd, videoLd } from "@/lib/structured-data";
import { JsonLd } from "@/components/seo/JsonLd";
import { PlayButton } from "@/components/music/PlayButton";
import { PlatformLinks } from "@/components/music/PlatformLinks";
import { Countdown } from "@/components/music/Countdown";
import { VideoFacade } from "@/components/music/VideoFacade";
import { streamableQueue } from "@/components/music/summary";
import { SiteFooter } from "@/components/site/SiteFooter";

export const revalidate = 3600;
export const dynamicParams = true; // new releases render on first visit

export async function generateStaticParams() {
  const rs = await prisma.release.findMany({ where: { isPublished: true }, select: { slug: true } });
  return LOCALES.flatMap((lang) => rs.map((r) => ({ lang, slug: r.slug })));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/music/[slug]">): Promise<Metadata> {
  const { lang, slug } = await params;
  if (!isLocale(lang)) return {};
  const [data, site] = await Promise.all([getRelease(slug, lang), getSite(lang)]);
  if (!data) return { title: "404", robots: { index: false } };
  const r = data.release;
  const dict = getDictionary(lang);
  const plain = r.description.replace(/[#*_>`[\]()]/g, "").replace(/\s+/g, " ").trim();
  const genre = site.genres.length ? ` · ${site.genres.slice(0, 3).join(", ")}` : "";
  const desc = `${r.title} – ${dict.types[r.type]} ${dict.meta.by} ${site.name} (${r.releaseDate.getFullYear()})${genre}. ${plain}`.slice(0, 180).trim();
  return pageMetadata({ lang, path: `/music/${r.slug}`, title: `${r.title} (${dict.types[r.type]})`, description: desc, ogType: "music.album", ownImage: true });
}

export default async function ReleasePage({ params }: PageProps<"/[lang]/music/[slug]">) {
  const { lang, slug } = await params;
  if (!isLocale(lang)) notFound();
  const [data, site] = await Promise.all([getRelease(slug, lang), getSite(lang)]);
  if (!data) notFound();
  const { release: r, newer, older } = data;
  const dict = getDictionary(lang);
  const queue = streamableQueue(r, lang);
  const upcoming = r.releaseDate > new Date();
  const links = releaseLinks(r);
  const total = r.tracks.reduce((s, t) => s + (t.durationSec ?? 0), 0);

  return (
    <main className="sk-release" style={{ "--acc": r.accent } as React.CSSProperties}>
      <JsonLd data={[
        releaseLd(r, site.name, lang),
        breadcrumbLd([{ name: site.name, path: "/" }, { name: dict.sections.discography, path: "/music" }, { name: r.title, path: `/music/${r.slug}` }], lang),
        ...r.videos.map((v) => videoLd(v, site.name)).filter((x): x is NonNullable<typeof x> => !!x),
      ]} />
      <div className="sk-release-bg" aria-hidden="true">
        {r.coverUrl && <Image src={r.coverUrl} alt="" fill sizes="100vw" priority={false} />}
      </div>
      <div className="sk-wrap">
        <nav className="sk-crumbs" aria-label="Breadcrumb">
          <Link href={localePath(lang, "/music")} data-morph>← {dict.release.allMusic}</Link>
        </nav>
        <header className="sk-release-head">
          <div className="sk-release-art">
            <CoverMorph slug={r.slug}>
              <div className="sk-release-cover">
                {r.coverUrl ? <Image src={r.coverUrl} alt={`${r.title} – Cover`} fill priority sizes="(max-width: 860px) 86vw, 420px" /> : <span className="sk-rcard-ph">{r.title.slice(0, 1)}</span>}
              </div>
            </CoverMorph>
          </div>
          <div className="sk-release-info">
            <p className="sk-eyebrow">{dict.types[r.type]} · {site.name}</p>
            <FitTitle as="h1" className="sk-h1 sk-release-title" text={r.title} min={22} max={48} />
            <p className="sk-meta">
              {upcoming ? dict.release.comingSoon : dict.release.out}{" "}
              <time dateTime={r.releaseDate.toISOString()}>{formatDate(r.releaseDate, lang)}</time>
              {r.tracks.length > 0 && <> · {r.tracks.length} {dict.player.tracks}</>}
              {total > 0 && <> · {Math.round(total / 60)} {dict.release.minutes}</>}
            </p>
            {upcoming && <Countdown to={r.releaseDate.toISOString()} labels={dict.release.countdown} />}
            <div className="sk-actions">
              {queue[0] && <PlayButton track={queue[0]} queue={queue} label={dict.release.listen} pauseLabel={dict.player.pause}><span>{dict.release.listen}</span></PlayButton>}
              {upcoming && r.presaveUrl && <a className="sk-btn sk-btn-primary" href={r.presaveUrl} target="_blank" rel="noopener noreferrer">{dict.release.presave}</a>}
            </div>
            <PlatformLinks links={links} label={dict.release.listenOn} />
          </div>
        </header>

        {r.tracks.length > 0 && (
          <section className="sk-sec" aria-labelledby="h-tracks">
            <h2 className="sk-eyebrow" id="h-tracks">{dict.release.tracklist}</h2>
            <ol className="sk-tracks">
              {r.tracks.map((t) => {
                const pt = queue.find((q) => q.id === t.id);
                return (
                  <li key={t.id}>
                    <span className="sk-tn">{String(t.number).padStart(2, "0")}</span>
                    {pt ? (
                      <PlayButton track={pt} queue={queue} label={`${dict.release.playTrack}: ${t.title}`} pauseLabel={dict.player.pause} className="sk-track-play" size={14} />
                    ) : <span className="sk-track-play" aria-hidden="true" data-disabled="true" />}
                    <span className="sk-tt">{t.title}</span>
                    <span className="sk-td">{formatDuration(t.durationSec)}</span>
                    {t.lyrics && (
                      <details className="sk-lyrics">
                        <summary>{dict.release.lyrics}</summary>
                        <p>{t.lyrics}</p>
                      </details>
                    )}
                  </li>
                );
              })}
            </ol>
          </section>
        )}

        {r.description && (
          <section className="sk-sec sk-md sk-release-text">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{r.description}</ReactMarkdown>
          </section>
        )}

        {r.videos.length > 0 && (
          <section className="sk-sec" aria-labelledby="h-rvideo">
            <h2 className="sk-eyebrow" id="h-rvideo">{dict.release.video}</h2>
            <ul className="sk-videos">
              {r.videos.map((v) => (
                <li key={v.id}><VideoFacade url={v.youtubeUrl} title={v.title || r.title} playLabel={dict.player.play} /></li>
              ))}
            </ul>
          </section>
        )}

        {r.credits && (
          <section className="sk-sec sk-credits" aria-labelledby="h-credits">
            <h2 className="sk-eyebrow" id="h-credits">{dict.release.credits}</h2>
            <div className="sk-md"><ReactMarkdown remarkPlugins={[remarkGfm]}>{r.credits}</ReactMarkdown></div>
          </section>
        )}

        <nav className="sk-pager" aria-label={dict.sections.discography}>
          {older ? <Link href={localePath(lang, `/music/${older.slug}`)} rel="prev"><small>← {dict.release.prev}</small><b>{older.title}</b></Link> : <span />}
          {newer ? <Link href={localePath(lang, `/music/${newer.slug}`)} rel="next" className="sk-pager-next"><small>{dict.release.next} →</small><b>{newer.title}</b></Link> : <span />}
        </nav>
        <SiteFooter lang={lang} name={site.name} social={site.social} dict={dict} />
      </div>
    </main>
  );
}
