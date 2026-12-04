"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { localePath, stripLocale } from "@/i18n/config";
import { FitTitle } from "@/components/site/FitTitle";

const T = {
  de: { title: "Signal verloren", text: "Diese Seite gibt es nicht.", back: "Zur Startseite" },
  en: { title: "Signal lost", text: "This page doesn't exist.", back: "Back home" },
};

export default function NotFound() {
  const { lang } = stripLocale(usePathname() || "/");
  const t = T[lang];
  return (
    <main className="sk-wrap sk-subpage sk-404">
      <p className="sk-eyebrow">404</p>
      <FitTitle as="h1" className="sk-h1" text={t.title} min={24} max={69} />
      <p className="sk-meta">{t.text}</p>
      <Link href={localePath(lang, "/")} className="sk-btn sk-btn-primary">{t.back}</Link>
    </main>
  );
}
