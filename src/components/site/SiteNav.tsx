"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { localePath, stripLocale, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";

export function SiteNav({ lang, name, logoUrl, dict, hasVideos }: { lang: Locale; name: string; logoUrl: string | null; dict: Dictionary["nav"]; hasVideos: boolean }) {
  const pathname = usePathname();
  const { path } = stripLocale(pathname);
  // The menu belongs to the page it was opened on, so navigating closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const setOpen = (v: boolean | ((o: boolean) => boolean)) =>
    setOpenOn((typeof v === "function" ? v(open) : v) ? pathname : null);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => {
    document.documentElement.style.overflow = open ? "hidden" : "";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpenOn(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  // The link-in-bio page keeps its own minimal chrome.
  if (path === "/bio") return null;

  const items = [
    { href: "/music", label: dict.music },
    // The homepage only renders #videos when there are videos.
    ...(hasVideos ? [{ href: "/#videos", label: dict.videos }] : []),
    { href: "/lab", label: dict.lab },
    { href: "/bio", label: dict.bio },
  ];
  const other: Locale = lang === "de" ? "en" : "de";
  const isActive = (href: string) => !href.includes("#") && (path === href || path.startsWith(`${href}/`));

  return (
    <header className="sk-nav" data-scrolled={scrolled || open ? "true" : "false"} data-open={open ? "true" : "false"}>
      <Link href={localePath(lang, "/")} className="sk-nav-brand" aria-label={`${name} – ${dict.home}`}>
        {logoUrl ? <Image src={logoUrl} alt="" width={96} height={60} style={{ height: 30, width: "auto" }} /> : <span>{name}</span>}
      </Link>
      <nav id="sk-nav-menu" className="sk-nav-links" aria-label="Main">
        {items.map((it) => (
          <Link key={it.href} href={localePath(lang, it.href)} aria-current={isActive(it.href) ? "page" : undefined}>
            {it.label}
          </Link>
        ))}
        <Link href={localePath(other, path)} hrefLang={other} lang={other} className="sk-nav-lang" aria-label={`${dict.language}: ${other.toUpperCase()}`}>
          <span aria-hidden="true">{lang.toUpperCase()}</span> / <b>{other.toUpperCase()}</b>
        </Link>
      </nav>
      <button type="button" className="sk-nav-burger" aria-expanded={open} aria-controls="sk-nav-menu" onClick={() => setOpen((o) => !o)}>
        <span className="sr-only">{open ? dict.close : dict.menu}</span>
        <i aria-hidden="true" /><i aria-hidden="true" />
      </button>
    </header>
  );
}
