import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { isLocale, localePath, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { pageMetadata } from "@/lib/seo";
import { getSite } from "@/lib/site";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { getHomeBlocks, getLabItems, getLatestRelease, getReleases, getVideos, releaseLinks } from "@/lib/music";
import { blockIdOf, isFixedKey, resolveHomeSections, type FixedSectionKey } from "@/lib/home-sections";
import { formatDate } from "@/lib/i18n";
import { artistLd, discographyLd, videoLd, websiteLd } from "@/lib/structured-data";
import { JsonLd } from "@/components/seo/JsonLd";
import { FitTitle } from "@/components/site/FitTitle";
import { CoverMorph } from "@/components/site/CoverMorph";
import { Hero } from "@/components/home/Hero";
import { Discography } from "@/components/home/Discography";
import { LabBoard } from "@/components/home/LabBoard";
import { PlayButton } from "@/components/music/PlayButton";
import { PlatformLinks } from "@/components/music/PlatformLinks";
import { Countdown } from "@/components/music/Countdown";
import { VideoFacade } from "@/components/music/VideoFacade";
import { streamableQueue, toSummary } from "@/components/music/summary";
import { SiteFooter } from "@/components/site/SiteFooter";
import { notFound } from "next/navigation";

export const revalidate = 3600;

export async function generateMetadata({ params }: PageProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const site = await getSite(lang);
  const desc = [site.tagline, site.bio].filter(Boolean).join(" – ");
  const dict = getDictionary(lang);
  return pageMetadata({ lang, path: "/", absoluteTitle: homeTitle(site.name, site.genres, dict.meta.homeTitle), description: desc || undefined, ogType: "profile" });
}

/** "Sketchy – Indie & Electronic · Offizielle Website": genres make the brand name unambiguous. */
function homeTitle(name: string, genres: string[], suffix: string) {
  const g = genres.slice(0, 2).join(" & ");
  return g ? `${name} – ${g} · ${suffix}` : `${name} – ${suffix}`;
}

export default async function HomePage({ params }: PageProps<"/[lang]">) {
  const { lang: l } = await params;
  if (!isLocale(l)) notFound();
  const lang: Locale = l;
  const dict = getDictionary(lang);
  const [site, latest, releases, videos, lab, blocks] = await Promise.all([
    getSite(lang), getLatestRelease(lang), getReleases(lang), getVideos(lang), getLabItems(lang), getHomeBlocks(lang),
  ]);
  const blockById = new Map(blocks.map((b) => [b.id, b]));
  const sections = resolveHomeSections(site.profile?.homeSections, blocks.map((b) => b.id)).filter((s) => s.enabled);
  const now = new Date();
  const latestShown = !!latest && sections.some((s) => s.key === "latest");

  const render: Record<FixedSectionKey, () => React.ReactNode> = {
    latest: () => {
      if (!latest) return null;
      const q = streamableQueue(latest, lang);
      const upcoming = latest.releaseDate > now;
      const links = releaseLinks(latest);
      return (
        <section key="latest" id="latest" className="sk-sec sk-latest" style={{ "--acc": latest.accent } as React.CSSProperties} aria-labelledby="h-latest">
          <div className="sk-latest-art">
            <CoverMorph slug={latest.slug}>
              <Link className="sk-latest-cover" href={localePath(lang, `/music/${latest.slug}`)} data-morph aria-label={`${latest.title} – ${dict.release.tracklist}`}>
                {latest.coverUrl && <Image src={latest.coverUrl} alt={`${latest.title} – Cover`} fill sizes="(max-width: 860px) 90vw, 460px" />}
              </Link>
            </CoverMorph>
          </div>
          <div className="sk-latest-body">
            <p className="sk-eyebrow" id="h-latest">{dict.sections.latest} · {dict.types[latest.type]}</p>
            <FitTitle as="h2" className="sk-h2" text={latest.title} min={22} max={46} />
            <p className="sk-meta">
              {upcoming ? dict.release.comingSoon : dict.release.out}{" "}
              <time dateTime={latest.releaseDate.toISOString()}>{formatDate(latest.releaseDate, lang)}</time>
            </p>
            {upcoming && <Countdown to={latest.releaseDate.toISOString()} labels={dict.release.countdown} />}
            {latest.description && <p className="sk-lede">{latest.description.split("\n")[0].replace(/[#*_>`]/g, "")}</p>}
            <div className="sk-actions">
              {q[0] && <PlayButton track={q[0]} queue={q} label={dict.release.listen} pauseLabel={dict.player.pause}><span>{dict.release.listen}</span></PlayButton>}
              {upcoming && latest.presaveUrl && <a className="sk-btn sk-btn-primary" href={latest.presaveUrl} target="_blank" rel="noopener noreferrer">{dict.release.presave}</a>}
              <Link className="sk-btn sk-btn-ghost" href={localePath(lang, `/music/${latest.slug}`)} data-morph>{dict.release.tracklist} →</Link>
            </div>
            <PlatformLinks links={links} label={dict.release.listenOn} compact />
          </div>
        </section>
      );
    },
    discography: () =>
      releases.length === 0 ? null : (
        <section key="discography" id="discography" className="sk-sec" aria-labelledby="h-disco">
          <header className="sk-sec-head">
            <h2 className="sk-h2" id="h-disco">{dict.sections.discography}</h2>
            <Link href={localePath(lang, "/music")} className="sk-more">{dict.release.allMusic} →</Link>
          </header>
          <Discography
            releases={releases.slice(0, 8).map((r) => toSummary(r, lang, dict))}
            filters={(["ALL", "SINGLE", "EP", "ALBUM", "MIXTAPE"] as const).map((k) => ({ key: k, label: dict.types[k] }))}
            playLabel={dict.release.playTrack}
            morphSkip={latestShown ? latest?.slug : undefined}
          />
        </section>
      ),
    videos: () =>
      videos.length === 0 ? null : (
        <section key="videos" id="videos" className="sk-sec" aria-labelledby="h-videos">
          <header className="sk-sec-head"><h2 className="sk-h2" id="h-videos">{dict.sections.videos}</h2></header>
          <ul className="sk-videos">
            {videos.map((v) => (
              <li key={v.id}>
                <VideoFacade url={v.youtubeUrl} title={v.title || site.name} playLabel={dict.player.play} />
                {v.title && <p className="sk-video-title">{v.title}</p>}
              </li>
            ))}
          </ul>
        </section>
      ),
    lab: () =>
      lab.length === 0 ? null : (
        <section key="lab" id="lab" className="sk-sec" aria-labelledby="h-lab">
          <header className="sk-sec-head">
            <div>
              <h2 className="sk-h2" id="h-lab">{dict.lab.title}</h2>
              <p className="sk-meta">{dict.lab.intro}</p>
            </div>
            <Link href={localePath(lang, "/lab")} className="sk-more">{dict.lab.open} →</Link>
          </header>
          <LabBoard items={lab.slice(0, 7)} playLabel={dict.lab.play} dragHint={dict.lab.drag} compact />
        </section>
      ),
    about: () =>
      !site.homeAbout ? null : (
        <section key="about" id="about" className="sk-sec sk-about" aria-labelledby="h-about">
          <h2 className="sk-eyebrow" id="h-about">{dict.sections.about}</h2>
          <div className="sk-about-text"><ReactMarkdown remarkPlugins={[remarkGfm]}>{site.homeAbout}</ReactMarkdown></div>
        </section>
      ),
    links: () => (
      <section key="links" className="sk-sec sk-linkscta" aria-label={dict.links.cta}>
        <Link href={localePath(lang, "/bio")} className="sk-bigcta">
          <span>{dict.links.cta}</span>
          <i aria-hidden="true">→</i>
        </Link>
      </section>
    ),
  };

  // Custom section: title, Markdown text, optional image and button.
  const renderBlock = (id: string) => {
    const b = blockById.get(id);
    if (!b || !(b.title || b.body || b.imageUrl)) return null;
    const external = !!b.buttonUrl && /^https?:\/\//i.test(b.buttonUrl);
    const hId = `h-block-${b.id}`;
    return (
      <section key={`block:${b.id}`} id={`block-${b.id}`} className={`sk-sec sk-block${b.imageUrl ? " sk-block-media" : ""}`} aria-labelledby={b.title ? hId : undefined}>
        {b.imageUrl && (
          <div className="sk-block-img">
            <Image src={b.imageUrl} alt="" fill sizes="(max-width: 860px) 92vw, 520px" />
          </div>
        )}
        <div className="sk-block-body">
          {b.title && <h2 className="sk-h2" id={hId}>{b.title}</h2>}
          {b.body && <div className="sk-md"><ReactMarkdown remarkPlugins={[remarkGfm]}>{b.body}</ReactMarkdown></div>}
          {b.buttonUrl && b.buttonLabel && (
            <div className="sk-actions">
              <a className="sk-btn sk-btn-primary" href={b.buttonUrl} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
                {b.buttonLabel}{external ? " ↗" : " →"}
              </a>
            </div>
          )}
        </div>
      </section>
    );
  };

  const ld = [
    artistLd({
      name: site.name, description: site.bio || site.tagline, image: site.ogImage, social: site.social, lang,
      genres: site.genres, location: site.location, alternateNames: site.alternateNames,
    }),
    websiteLd(site.name, lang),
    ...(releases.length ? [discographyLd(releases, site.name, lang)] : []),
    ...videos.map((v) => videoLd(v, site.name)).filter((x): x is NonNullable<typeof x> => !!x),
  ];

  return (
    <>
      <JsonLd data={ld} />
      <main>
        <Hero name={site.name} logoUrl={site.logoUrl} kicker={site.heroKicker} tagline={site.tagline} dict={dict} />
        <div id="sk-content" className="sk-wrap sk-home">
          {sections.map((s) => (isFixedKey(s.key) ? render[s.key]() : renderBlock(blockIdOf(s.key) ?? "")))}
          <SiteFooter lang={lang} name={site.name} social={site.social} dict={dict} />
        </div>
      </main>
    </>
  );
}
