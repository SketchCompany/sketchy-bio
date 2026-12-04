import Image from "next/image";
import Link from "next/link";
import { HeroPlayer } from "@/components/player3d/HeroPlayer";
import { localePath, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { releaseSuffix, type PlayerTrack } from "@/components/player/types";

export function Hero({ lang, name, logoUrl, kicker, tagline, first, dict }: {
  lang: Locale;
  name: string;
  logoUrl: string | null;
  kicker: string;
  tagline: string;
  first: PlayerTrack | null;
  dict: Dictionary;
}) {
  return (
    <section className="sk-home-hero" aria-labelledby="sk-hero-title">
      <div className="sk-hero-logo" aria-hidden="true">
        <Image src={logoUrl || "/sketchy-logo.png"} alt="" fill priority sizes="(max-width: 760px) 125vw, 100vw" />
      </div>
      <div className="sk-hero-stage">
        <HeroPlayer dict={dict.player} hero={dict.hero} />
      </div>
      <div className="sk-hero-copy">
        {kicker && <p className="sk-kick">{kicker}</p>}
        <h1 id="sk-hero-title" className="sk-hero-title">{name}</h1>
        {tagline && <p className="sk-hero-tagline">{tagline}</p>}
        {first && (
          <p className="sk-hero-now">
            <span>{dict.hero.nowPlaying}</span>{" "}
            <Link href={localePath(lang, `/music/${first.release.slug}`)}>{first.title}{releaseSuffix(first) ? ` — ${releaseSuffix(first)}` : ""}</Link>
          </p>
        )}
      </div>
      <a href="#sk-content" className="sk-scrollcue">
        <span>{dict.hero.scroll}</span>
        <i aria-hidden="true" />
      </a>
    </section>
  );
}
