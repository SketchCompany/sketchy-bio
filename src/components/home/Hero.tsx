import Image from "next/image";
import { HeroPlayer } from "@/components/player3d/HeroPlayer";
import type { Dictionary } from "@/i18n/dictionaries";

export function Hero({ name, logoUrl, kicker, tagline, dict }: {
  name: string;
  logoUrl: string | null;
  kicker: string;
  tagline: string;
  dict: Dictionary;
}) {
  return (
    <section className="sk-home-hero" aria-labelledby="sk-hero-title">
      <div className="sk-hero-logo" aria-hidden="true">
        <Image src={logoUrl || "/sketchy-logo-mark.png"} alt="" fill priority sizes="(max-width: 760px) 125vw, 100vw" />
      </div>
      <div className="sk-hero-stage">
        <HeroPlayer dict={dict.player} hero={dict.hero} />
      </div>
      <div className="sk-hero-copy">
        {kicker && <p className="sk-kick">{kicker}</p>}
        <h1 id="sk-hero-title" className="sk-hero-title">{name}</h1>
        {tagline && <p className="sk-hero-tagline">{tagline}</p>}
      </div>
      <a href="#sk-content" className="sk-scrollcue">
        <span>{dict.hero.scroll}</span>
        <i aria-hidden="true" />
      </a>
    </section>
  );
}
