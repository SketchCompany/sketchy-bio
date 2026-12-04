import Image from "next/image";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { resolveTicker } from "@/lib/homepage";
import { getSite } from "@/lib/site";
import { localize } from "@/lib/i18n";
import { localePath, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { BentoGrid } from "@/components/public/BentoGrid";
import { Icon } from "@/components/public/Icon";

/** The link-in-bio page (formerly the homepage), now at /bio. */
export async function BioPage({ lang }: { lang: Locale }) {
  const [site, rawTiles] = await Promise.all([
    getSite(lang),
    prisma.bentoGridItem.findMany({ where: { isActive: true }, orderBy: { order: "asc" } }),
  ]);
  const dict = getDictionary(lang);
  const profile = site.profile;
  const tiles = rawTiles.map((t) => localize(t, ["title", "content", "tag"], lang));
  const social = site.social;

  const ticker = resolveTicker(profile?.ticker);
  const enTicker = (profile?.en as { tickerItems?: string[] } | null)?.tickerItems;
  const items = lang === "en" && enTicker?.some((s) => s.trim()) ? enTicker.filter((s) => s.trim()) : ticker.items;
  const tickerItems = items.length > 0 ? items : [site.tagline || "New music out now"];

  return (
    <div className="sk-bio">
      <main className="sk-wrap">
        <div className="sk-top">
          <Link href={localePath(lang, "/")} className="sk-bio-home">← {dict.bio.home}</Link>
          <span>{site.topLeft || "Self-hosted"}</span>
          <span>{site.topRight || "Transmission 001"}</span>
        </div>

        <section className="sk-hero">
          {profile?.logoUrl ? (
            <div className="sk-logo-stage">
              <h1 className="sr-only">{site.name} – Links</h1>
              <div className="sk-logo-inner">
                <Image
                  src={profile.logoUrl}
                  alt={profile.artistName}
                  width={1440}
                  height={899}
                  priority
                  sizes="(max-width: 1000px) 96vw, 1000px"
                  style={{ width: "100%", height: "auto" }}
                />
              </div>
            </div>
          ) : (
            <h1 style={{ fontFamily: "var(--sk-display)", fontSize: "calc(clamp(48px,12vw,120px) * var(--sk-display-scale))", overflowWrap: "anywhere" }}>
              {site.name}
            </h1>
          )}

          {site.heroKicker && <p className="sk-kick">{site.heroKicker}</p>}
          {site.tagline && <h2 className="sk-tagline">{site.tagline}</h2>}
          {site.bio && <p className="sk-subline">{site.bio}</p>}
        </section>

        {ticker.enabled && (
          <div className="sk-ticker" aria-hidden="true">
            <div style={{ animationDuration: `${ticker.speedSec}s` }}>
              {[0, 1].map((rep) =>
                tickerItems.map((item, i) => (
                  <span key={`${rep}-${i}`}>
                    <b>{item}</b>
                    <i style={{ paddingLeft: 22 }}>✳</i>
                  </span>
                )),
              )}
            </div>
          </div>
        )}

        {tiles.length > 0 ? (
          <BentoGrid tiles={tiles} />
        ) : (
          <p className="sk-subline" style={{ textAlign: "center", margin: "40px auto" }}>
            No tiles yet. Add some in the admin dashboard.
          </p>
        )}

        {social.length > 0 && (
          <div className="sk-social" aria-label="Social links">
            <span className="sk-lbl">Elsewhere /</span>
            {social.map((s) => (
              <a
                key={s.url}
                href={s.url}
                target="_blank"
                rel="noopener noreferrer"
                className="sk-chip"
              >
                {s.icon && <Icon name={s.icon} />} {s.label}
              </a>
            ))}
          </div>
        )}

        <footer className="sk-footer">
          <span>
            © {new Date().getFullYear()} {site.name}
          </span>
          <nav className="sk-legal-links" aria-label={dict.footer.legal}>
            <Link href={localePath(lang, "/impressum")}>{dict.footer.imprint}</Link>
            <Link href={localePath(lang, "/datenschutz")}>{dict.footer.privacy}</Link>
            <Link href={localePath(lang, "/agb")}>{dict.footer.terms}</Link>
          </nav>
        </footer>
      </main>
    </div>
  );
}
