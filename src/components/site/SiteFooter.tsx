import Link from "next/link";
import { Icon } from "@/components/public/Icon";
import { localePath, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import type { SocialLink } from "@/lib/site";

export function SiteFooter({ lang, name, social, dict }: { lang: Locale; name: string; social: SocialLink[]; dict: Dictionary }) {
  return (
    <footer className="sk-sitefoot">
      {social.length > 0 && (
        <ul className="sk-social" aria-label={dict.sections.links}>
          {social.map((s) => (
            <li key={s.url}>
              <a href={s.url} target="_blank" rel="noopener noreferrer me" className="sk-chip">
                {s.icon && <Icon name={s.icon} />} {s.label}
              </a>
            </li>
          ))}
        </ul>
      )}
      <div className="sk-footer">
        <span>© {new Date().getFullYear()} {name}</span>
        <nav className="sk-legal-links" aria-label={dict.footer.legal}>
          <Link href={localePath(lang, "/impressum")}>{dict.footer.imprint}</Link>
          <Link href={localePath(lang, "/datenschutz")}>{dict.footer.privacy}</Link>
          <Link href={localePath(lang, "/agb")}>{dict.footer.terms}</Link>
        </nav>
      </div>
    </footer>
  );
}
