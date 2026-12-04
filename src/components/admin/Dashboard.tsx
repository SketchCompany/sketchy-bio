"use client";

import { useEffect, useState } from "react";
import type { BentoGridItem, HomeBlock, LabItem, LegalPage, Profile, Video } from "@prisma/client";
import { Disc3, FlaskConical, Home, LayoutGrid, Palette, Scale, UserRound, Video as VideoIcon } from "lucide-react";
import { TilesPanel } from "./TilesPanel";
import { ProfileForm } from "./ProfileForm";
import { ThemeEditor } from "./ThemeEditor";
import { LegalEditor } from "./LegalEditor";
import { HomePanel } from "./HomePanel";
import { ReleasesPanel, type ReleaseRow } from "./ReleasesPanel";
import { VideosPanel } from "./VideosPanel";
import { LabPanel } from "./LabPanel";
import { TranslateContext, enOf } from "./i18n-fields";
import { resolveHomeSections } from "@/lib/home-sections";

const SECTIONS = [
  { key: "home", label: "Startseite", icon: Home, desc: "Hero-Player, Abschnitte und eigene Texte" },
  { key: "releases", label: "Releases", icon: Disc3, desc: "Singles, EPs, Alben, Titel und Audio" },
  { key: "videos", label: "Videos", icon: VideoIcon, desc: "YouTube-Videos" },
  { key: "lab", label: "Lab", icon: FlaskConical, desc: "Experimentelles Skizzenbuch" },
  { key: "bio", label: "Bio-Seite", icon: LayoutGrid, desc: "Link-in-Bio-Kacheln unter /bio" },
  { key: "profile", label: "Profil & SEO", icon: UserRound, desc: "Name, Texte, Bilder, Socials, Google" },
  { key: "appearance", label: "Aussehen", icon: Palette, desc: "Farben der Website" },
  { key: "legal", label: "Rechtliches", icon: Scale, desc: "Impressum, Datenschutz, AGB" },
] as const;

type Key = (typeof SECTIONS)[number]["key"];

export function Dashboard({
  profile, tiles, legalPages, releases, videos, labItems, homeBlocks, canTranslate,
}: {
  profile: Profile | null;
  tiles: BentoGridItem[];
  legalPages: LegalPage[];
  releases: ReleaseRow[];
  videos: Video[];
  labItems: LabItem[];
  homeBlocks: HomeBlock[];
  canTranslate: boolean;
}) {
  const [active, setActive] = useState<Key>("home");

  // Remember the open section across refreshes (#releases etc.).
  useEffect(() => {
    const h = window.location.hash.slice(1);
    // Reading the URL hash is only possible after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (SECTIONS.some((s) => s.key === h)) setActive(h as Key);
  }, []);
  const go = (k: Key) => {
    setActive(k);
    history.replaceState(null, "", `#${k}`);
  };
  const meta = SECTIONS.find((s) => s.key === active)!;
  const trackOpts = releases.flatMap((r) => r.tracks.filter((t) => t.audioStatus === "READY").map((t) => ({ id: t.id, label: `${t.title} · ${r.title}` })));

  return (
    <TranslateContext.Provider value={canTranslate}>
      <div className="grid gap-6 md:grid-cols-[210px_1fr]">
        <nav aria-label="Bereiche" className="md:sticky md:top-6 md:self-start">
          <select className="w-full rounded-md border bg-background p-2 md:hidden" value={active} onChange={(e) => go(e.target.value as Key)} aria-label="Bereich wählen">
            {SECTIONS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
          </select>
          <ul className="hidden space-y-0.5 md:block">
            {SECTIONS.map((s) => (
              <li key={s.key}>
                <button
                  type="button"
                  onClick={() => go(s.key)}
                  aria-current={active === s.key ? "page" : undefined}
                  className={`flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-sm transition-colors ${active === s.key ? "bg-primary/15 font-medium text-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
                >
                  <s.icon className="size-4" /> {s.label}
                </button>
              </li>
            ))}
          </ul>
          {!canTranslate && (
            <p className="mt-4 hidden rounded-md border border-dashed p-3 text-xs text-muted-foreground md:block">
              Auto-Übersetzung ist aus. Trag einen kostenlosen DeepL-API-Key als <code>DEEPL_API_KEY</code> in die <code>.env</code> ein, um sie einzuschalten.
            </p>
          )}
        </nav>
        <section className="min-w-0">
          <header className="mb-5">
            <h2 className="text-lg font-semibold">{meta.label}</h2>
            <p className="text-sm text-muted-foreground">{meta.desc}</p>
          </header>
          {active === "home" && <HomePanel sections={resolveHomeSections(profile?.homeSections, homeBlocks.map((b) => b.id))} releases={releases} blocks={homeBlocks} about={profile?.homeAbout ?? ""} aboutEn={enOf(profile?.en, "homeAbout")} />}
          {active === "releases" && <ReleasesPanel releases={releases} />}
          {active === "videos" && <VideosPanel videos={videos} releases={releases.map((r) => ({ id: r.id, title: r.title }))} />}
          {active === "lab" && <LabPanel items={labItems} tracks={trackOpts} />}
          {active === "bio" && <TilesPanel tiles={tiles} />}
          {active === "profile" && <ProfileForm profile={profile} />}
          {active === "appearance" && <ThemeEditor profile={profile} />}
          {active === "legal" && <LegalEditor pages={legalPages} />}
        </section>
      </div>
    </TranslateContext.Provider>
  );
}
