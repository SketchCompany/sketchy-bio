import Link from "next/link";
import { HeroPlayer } from "@/components/player3d/HeroPlayer";
import { localePath, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import type { PlayerTrack } from "@/components/player/types";

export function Hero({ lang, name, kicker, tagline, first, dict }: {
  lang: Locale;
  name: string;
  kicker: string;
  tagline: string;
  first: PlayerTrack | null;
  dict: Dictionary;
}) {
  return (
    <section className="sk-home-hero" aria-labelledby="sk-hero-title">
      <div className="sk-hero-bgname" aria-hidden="true">{name}</div>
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
            <Link href={localePath(lang, `/music/${first.release.slug}`)}>{first.title} — {first.release.title}</Link>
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
