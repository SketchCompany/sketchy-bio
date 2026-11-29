import type { TileType } from "@prisma/client";

/** Extract a Spotify embed src from any open.spotify.com/<type>/<id> URL. */
export function spotifyEmbed(url: string): string | null {
  const m = url.match(/open\.spotify\.com\/(intl-[a-z]+\/)?(track|album|playlist|artist|episode|show)\/([A-Za-z0-9]+)/);
  if (!m) return null;
  return `https://open.spotify.com/embed/${m[2]}/${m[3]}`;
}

/** Extract a YouTube video id from watch, youtu.be, shorts or embed URLs. */
export function youtubeId(url: string): string | null {
  const m = url.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/,
  );
  return m ? m[1] : null;
}

export function youtubeEmbed(url: string): string | null {
  const id = youtubeId(url);
  return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
}

/** Apple Music pages embed by swapping the host. */
export function appleMusicEmbed(url: string): string | null {
  if (!/music\.apple\.com/.test(url)) return null;
  return url.replace(/^https?:\/\/music\.apple\.com/, "https://embed.music.apple.com");
}

/** SoundCloud uses its widget player wrapping the original URL. */
export function soundcloudEmbed(url: string): string | null {
  if (!/soundcloud\.com/.test(url)) return null;
  const params = new URLSearchParams({
    url,
    color: "%23C21A83",
    auto_play: "false",
    hide_related: "true",
    show_comments: "false",
    show_user: "true",
    visual: "true",
  });
  return `https://w.soundcloud.com/player/?${params.toString().replace("%2523", "%23")}`;
}

/**
 * Accept either a plain URL or a pasted `<iframe …>` snippet and return the
 * iframe's src. Non-iframe input is returned trimmed and unchanged.
 */
export function extractIframeSrc(input: string): string {
  const m = input.match(/<iframe[^>]*\ssrc\s*=\s*["']([^"']+)["']/i);
  return (m ? m[1] : input).trim();
}

/**
 * Pull a fixed pixel width/height off a pasted iframe (e.g. width="350" height="470").
 * Percentages and missing values mean the embed is fluid → null.
 */
export function iframeNativeSize(input: string): { w: number; h: number } | null {
  if (!/<iframe/i.test(input)) return null;
  const attr = (name: string) => {
    const m = input.match(new RegExp(`\\s${name}\\s*=\\s*["']?(\\d+)(px)?["'\\s>]`, "i"));
    return m ? Number(m[1]) : null;
  };
  const w = attr("width");
  const h = attr("height");
  return w && h && w >= 40 && h >= 40 ? { w, h } : null;
}

/** Resolve the iframe src for an embed tile from its stored url. */
export function embedSrc(type: TileType, url: string | null): string | null {
  if (!url) return null;
  switch (type) {
    case "SPOTIFY":
      return spotifyEmbed(url);
    case "YOUTUBE":
      return youtubeEmbed(url);
    case "APPLE_MUSIC":
      return appleMusicEmbed(url);
    case "SOUNDCLOUD":
      return soundcloudEmbed(url);
    case "EMBED": {
      // Generic: stored value may be a ready src or a full iframe snippet.
      const src = extractIframeSrc(url);
      // Known providers pasted as raw embeds get the same treatment as their own type.
      if (/youtube\.com\/embed\//.test(src)) return src.replace(/^https?:\/\/(www\.)?youtube\.com/, "https://www.youtube-nocookie.com");
      return src;
    }
    default:
      return null;
  }
}

/** Guess a tile type from a pasted URL or iframe snippet (used by the admin form). */
export function detectType(input: string): TileType {
  const isIframe = /<iframe/i.test(input);
  const url = extractIframeSrc(input);
  if (/open\.spotify\.com/.test(url)) return "SPOTIFY";
  if (/(youtube\.com|youtu\.be|youtube-nocookie\.com)/.test(url)) return "YOUTUBE";
  if (/music\.apple\.com/.test(url)) return "APPLE_MUSIC";
  if (/soundcloud\.com/.test(url)) return "SOUNDCLOUD";
  if (/\.(mp4|webm|mov)(\?|$)/i.test(url)) return "VIDEO";
  if (/\.(gif|png|jpe?g|webp|avif)(\?|$)/i.test(url)) return "IMAGE";
  if (isIframe) return "EMBED";
  return "LINK";
}

/**
 * How an embed should be fitted into its tile.
 * - "fill": the player is fluid, give it the whole tile.
 * - "snap": the player only lays out well at a few native heights; pick the
 *   closest one and scale the iframe so it exactly covers the tile.
 * - "fixed": a pasted iframe with a fixed pixel size; scale to fit that box.
 */
// radius: corner radius the player draws on its own card; the tile over-scans it.
// edge: width (native px) of a border the player draws around itself; it is clipped off.
export type EmbedFit =
  | { mode: "fill" }
  // minWidth: below this native width the player's layout gets cramped, so
  // never scale up so far that the iframe would be narrower than that.
  // bg: the player's own flat background. When set, a player that can't cover
  // the tile without cramping is centred and the tile is painted in this colour,
  // so the gap reads as part of the player instead of a band.
  | { mode: "snap"; heights: number[]; minWidth?: number; radius?: number; edge?: number; bg?: string }
  | { mode: "fixed"; w: number; h: number; radius?: number; edge?: number };

export function embedFit(
  type: TileType,
  src: string,
  native?: { w: number; h: number },
): EmbedFit {
  if (type === "SPOTIFY" || /open\.spotify\.com\/embed\//.test(src)) {
    // Spotify's player switches between a compact (152) and full (352) layout.
    return { mode: "snap", heights: [152, 352], radius: 12 };
  }
  if (type === "APPLE_MUSIC" || /embed\.music\.apple\.com/.test(src)) {
    // Single song ≈ 175, album/playlist ≈ 450.
    return { mode: "snap", heights: [175, 450], radius: 12 };
  }
  if (/bandcamp\.com\/EmbeddedPlayer/i.test(src)) {
    // Slim player (artwork small/none, no track list) is 120px; the big artwork
    // card is 470px tall at 350px wide.
    // Bandcamp paints its player in `bgcol` (white unless set), framed by a 1px border.
    const bg = `#${/[?&/]bgcol=([0-9a-f]{6})/i.exec(src)?.[1] ?? "ffffff"}`;
    if (/size=small/i.test(src)) return { mode: "snap", heights: [42], edge: 1, bg };
    if (/artwork=(small|none)/i.test(src) && !/tracklist=true/i.test(src)) {
      return { mode: "snap", heights: [120], minWidth: 300, edge: 1, bg };
    }
    return { mode: "fixed", w: 350, h: 470, edge: 1 };
  }
  if (type === "EMBED" && native) return { mode: "fixed", w: native.w, h: native.h };
  // YouTube, SoundCloud (visual) and unknown embeds are fluid.
  return { mode: "fill" };
}
