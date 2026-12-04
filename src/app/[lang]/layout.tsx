import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { fontVars } from "../fonts";
import { baseSiteMetadata } from "@/lib/seo";
import { getSite } from "@/lib/site";
import { themeStyleVars } from "@/lib/theme";
import { isLocale, LOCALES } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { getHeroQueue } from "@/lib/music";
import { PlayerProvider } from "@/components/player/PlayerProvider";
import { MiniPlayer } from "@/components/player/MiniPlayer";
import { SiteNav } from "@/components/site/SiteNav";
import "../globals.css";
import "../site.css";

// No `dynamicParams = false` here: with it, Next 16 answers every page with a
// cached 404 (NoFallbackError) once an admin action calls revalidatePath.
// Unknown locales still 404 through the isLocale() check below.
export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return baseSiteMetadata(lang);
}

export const viewport: Viewport = { themeColor: "#000000", colorScheme: "dark" };

// Root layout of the public site. The player lives here so music keeps
// playing while visitors move between pages.
export default async function SiteLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const [site, queue] = await Promise.all([getSite(lang), getHeroQueue(lang)]);
  const dict = getDictionary(lang);

  return (
    <html lang={lang} suppressHydrationWarning className={`${fontVars} h-full antialiased`}>
      {/* suppressHydrationWarning: browser extensions inject attributes on <body>. */}
      <body className="min-h-full" suppressHydrationWarning>
        <div className="sk-page sk-site" style={themeStyleVars(site.profile?.theme)}>
          <div className="sk-grain" aria-hidden="true" />
          <div className="sk-scan" aria-hidden="true" />
          <PlayerProvider queue={queue} artist={site.name}>
            <SiteNav lang={lang} name={site.name} logoUrl={site.logoUrl} dict={dict.nav} />
            {children}
            <MiniPlayer dict={dict.player} />
          </PlayerProvider>
        </div>
      </body>
    </html>
  );
}
