import { Icon } from "@/components/public/Icon";
import { brandColor } from "@/components/public/brand-icons";
import type { ReleaseLink } from "@/lib/music";

/** Pick an icon for a streaming/store link from its platform name or URL. */
export function platformIcon(l: ReleaseLink): string {
  const s = `${l.platform} ${l.url}`.toLowerCase();
  if (s.includes("spotify")) return "spotify";
  if (s.includes("apple") || s.includes("itunes")) return "applemusic";
  if (s.includes("deezer")) return "deezer";
  if (s.includes("tidal")) return "tidal";
  // YouTube Music before YouTube: its URL (music.youtube.com) contains both.
  if (s.includes("music.youtube") || s.includes("youtube music") || s.includes("youtubemusic")) return "youtubemusic";
  if (s.includes("youtube") || s.includes("youtu.be")) return "youtube";
  if (s.includes("soundcloud")) return "soundcloud";
  if (s.includes("bandcamp")) return "bandcamp";
  if (s.includes("beatport")) return "beatport";
  if (s.includes("audiomack")) return "audiomack";
  if (s.includes("napster")) return "napster";
  if (s.includes("pandora")) return "pandora";
  if (s.includes("tiktok")) return "tiktok";
  if (s.includes("instagram")) return "instagram";
  if (/(shop|store|merch)/.test(s)) return "bag";
  return "music";
}

function linkName(l: ReleaseLink): string {
  if (l.platform?.trim()) return l.platform.trim();
  try {
    return new URL(l.url).hostname.replace(/^www\./, "");
  } catch {
    return l.url;
  }
}

/** Store / streaming links as icon-only buttons with the official brand marks. */
export function PlatformLinks({ links, label, compact = false }: { links: ReleaseLink[]; label: string; compact?: boolean }) {
  if (links.length === 0) return null;
  return (
    <ul className={`sk-platforms${compact ? " sk-platforms-compact" : ""}`} aria-label={label}>
      {links.map((l) => {
        const icon = platformIcon(l);
        const name = linkName(l);
        const brand = brandColor(icon);
        return (
          <li key={l.url}>
            <a href={l.url} target="_blank" rel="noopener noreferrer" className="sk-store" aria-label={name} title={name}
              style={brand ? ({ "--brand": brand } as React.CSSProperties) : undefined}>
              <Icon name={icon} />
            </a>
          </li>
        );
      })}
    </ul>
  );
}
