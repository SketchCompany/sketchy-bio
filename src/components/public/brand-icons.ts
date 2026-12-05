import {
  siApplemusic, siAudiomack, siBandcamp, siBeatport, siDeezer, siDiscord, siInstagram, siNapster,
  siPandora, siSoundcloud, siSpotify, siTidal, siTiktok, siYoutube, siYoutubemusic,
  type SimpleIcon,
} from "simple-icons";

/**
 * Official brand marks from Simple Icons (CC0): the brands' own logo paths, 24×24 viewBox.
 * Named imports only, so the bundle carries just these. Amazon Music is not included:
 * Amazon had its marks removed from Simple Icons, so it falls back to the generic note.
 */
export const BRAND_ICONS: Record<string, SimpleIcon> = {
  spotify: siSpotify,
  applemusic: siApplemusic,
  apple: siApplemusic, // older social entries saved as "apple"
  deezer: siDeezer,
  tidal: siTidal,
  youtubemusic: siYoutubemusic,
  youtube: siYoutube,
  soundcloud: siSoundcloud,
  bandcamp: siBandcamp,
  beatport: siBeatport,
  audiomack: siAudiomack,
  napster: siNapster,
  pandora: siPandora,
  instagram: siInstagram,
  tiktok: siTiktok,
  discord: siDiscord,
};

/** Brand colour for hover states; near-black marks (TIDAL, TikTok) would vanish on the black page. */
export function brandColor(name: string): string | undefined {
  const hex = BRAND_ICONS[name]?.hex;
  if (!hex) return undefined;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance < 0.15 ? undefined : `#${hex}`;
}
