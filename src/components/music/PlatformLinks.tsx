import { Icon } from "@/components/public/Icon";
import type { ReleaseLink } from "@/lib/music";

/** Pick an icon for a streaming/store link from its platform name or URL. */
export function platformIcon(l: ReleaseLink): string {
  const s = `${l.platform} ${l.url}`.toLowerCase();
  if (s.includes("spotify")) return "spotify";
  if (s.includes("apple") || s.includes("itunes")) return "apple";
  if (s.includes("soundcloud")) return "soundcloud";
  if (s.includes("bandcamp")) return "bandcamp";
  if (s.includes("youtube") || s.includes("youtu.be")) return "youtube";
  if (s.includes("tiktok")) return "tiktok";
  if (s.includes("instagram")) return "instagram";
  if (/(shop|store|merch)/.test(s)) return "bag";
  return "music";
}

export function PlatformLinks({ links, label, compact = false }: { links: ReleaseLink[]; label: string; compact?: boolean }) {
  if (links.length === 0) return null;
  return (
    <ul className={`sk-platforms${compact ? " sk-platforms-compact" : ""}`} aria-label={label}>
      {links.map((l) => (
        <li key={l.url}>
          <a href={l.url} target="_blank" rel="noopener noreferrer" className="sk-chip">
            <Icon name={platformIcon(l)} /> {l.platform || new URL(l.url).hostname.replace(/^www\./, "")}
          </a>
        </li>
      ))}
    </ul>
  );
}
