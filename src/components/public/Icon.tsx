import type { SVGProps } from "react";
import { BRAND_ICONS } from "./brand-icons";

// Small hand-built glyph set (Lucide-style stroke) for generic symbols. Brand names
// (spotify, youtube, …) render the official marks from ./brand-icons instead.
// Monochrome, currentColor, so they inherit the token.
const PATHS: Record<string, React.ReactNode> = {
  mail: (
    <>
      <rect x="3" y="5.5" width="18" height="13" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M4 7l8 6 8-6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </>
  ),
  bag: (
    <>
      <path d="M6 8h12l-1 11H7z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M9 8a3 3 0 016 0" fill="none" stroke="currentColor" strokeWidth="1.6" />
    </>
  ),
  calendar: (
    <>
      <rect x="3.5" y="5" width="17" height="15" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M3.5 9.5h17M8 3.5v3M16 3.5v3" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </>
  ),
  play: <path d="M8 5v14l11-7z" fill="currentColor" />,
  arrow: <path d="M7 17L17 7M9 7h8v8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />,
  bolt: <path d="M13 3L5 13h5l-1 8 8-10h-5z" fill="currentColor" />,
  link: (
    <path d="M9 15l6-6M8 12l-1.5 1.5a3 3 0 004 4L12 16m0-8l1.5-1.5a3 3 0 014 4L16 12" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
  ),
  music: (
    <>
      <path d="M9 18V6l10-2v11" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <circle cx="7" cy="18" r="2" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="17" cy="15" r="2" fill="none" stroke="currentColor" strokeWidth="1.6" />
    </>
  ),
  image: (
    <>
      <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="8.5" cy="9.5" r="1.6" fill="currentColor" />
      <path d="M4 17l5-4 4 3 3-2 4 3" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    </>
  ),
};

export type IconName = keyof typeof PATHS | keyof typeof BRAND_ICONS;

export function Icon({ name, ...props }: { name: string } & SVGProps<SVGSVGElement>) {
  const brand = BRAND_ICONS[name];
  const path = brand ? <path d={brand.path} fill="currentColor" /> : PATHS[name] ?? PATHS.link;
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" {...props}>
      {path}
    </svg>
  );
}
