import type { Locale } from "./config";

// UI strings. Content (releases, bio, …) comes from the CMS instead.
const de = {
  nav: { home: "Start", music: "Musik", videos: "Videos", lab: "Lab", bio: "Links", menu: "Menü", close: "Schließen", language: "Sprache" },
  meta: { homeTitle: "Offizielle Website", by: "von", bio: "Bio & Links" },
  hero: { scroll: "Scrollen", loading: "Seite lädt…", noMusic: "Noch keine Musik veröffentlicht", tapToPlay: "Zum Abspielen drücken", playerLabel: "MP3-Player" },
  player: { play: "Abspielen", pause: "Pause", next: "Nächster Titel", prev: "Vorheriger Titel", menu: "Menü", volumeUp: "Lauter", volumeDown: "Leiser", hold: "Tasten sperren", shuffle: "Zufall / Wiederholen", select: "Auswählen", nowPlaying: "Läuft", locked: "Gesperrt", tracks: "Titel", close: "Player schließen" },
  sections: { latest: "Neuestes Release", discography: "Diskografie", videos: "Videos", lab: "Lab", about: "Über", links: "Überall sonst" },
  release: { listen: "Jetzt anhören", allMusic: "Alle Releases", out: "Erschienen", comingSoon: "Erscheint am", presave: "Pre-Save", countdown: { d: "Tage", h: "Std", m: "Min", s: "Sek" }, tracklist: "Titelliste", credits: "Credits", lyrics: "Songtext", listenOn: "Hören auf", prev: "Vorheriges", next: "Nächstes", video: "Video", playTrack: "Titel abspielen", minutes: "Min." },
  types: { ALL: "Alle", SINGLE: "Single", EP: "EP", ALBUM: "Album", MIXTAPE: "Mixtape" },
  lab: { title: "Lab", intro: "Skizzen, Demos und Fragmente. Zieh sie herum.", open: "Ganzes Lab öffnen", drag: "Ziehen", play: "Anhören" },
  about: { more: "Alle Links" },
  links: { cta: "Alle Links auf einen Blick" },
  footer: { legal: "Rechtliches", imprint: "Impressum", privacy: "Datenschutz", terms: "AGB" },
  legal: { germanOnly: "", back: "Zurück" },
  bio: { home: "Zur Homepage" },
  notFound: { title: "Signal verloren", text: "Diese Seite gibt es nicht.", back: "Zur Startseite" },
};

export type Dictionary = typeof de;

const en: Dictionary = {
  nav: { home: "Home", music: "Music", videos: "Videos", lab: "Lab", bio: "Links", menu: "Menu", close: "Close", language: "Language" },
  meta: { homeTitle: "Official website", by: "by", bio: "Bio & links" },
  hero: { scroll: "Scroll", loading: "Loading page…", noMusic: "No music released yet", tapToPlay: "Press to play", playerLabel: "MP3 player" },
  player: { play: "Play", pause: "Pause", next: "Next track", prev: "Previous track", menu: "Menu", volumeUp: "Volume up", volumeDown: "Volume down", hold: "Lock buttons", shuffle: "Shuffle / repeat", select: "Select", nowPlaying: "Playing", locked: "Locked", tracks: "Tracks", close: "Close player" },
  sections: { latest: "Latest release", discography: "Discography", videos: "Videos", lab: "Lab", about: "About", links: "Elsewhere" },
  release: { listen: "Listen now", allMusic: "All releases", out: "Released", comingSoon: "Out on", presave: "Pre-save", countdown: { d: "Days", h: "Hrs", m: "Min", s: "Sec" }, tracklist: "Tracklist", credits: "Credits", lyrics: "Lyrics", listenOn: "Listen on", prev: "Previous", next: "Next", video: "Video", playTrack: "Play track", minutes: "min" },
  types: { ALL: "All", SINGLE: "Single", EP: "EP", ALBUM: "Album", MIXTAPE: "Mixtape" },
  lab: { title: "Lab", intro: "Sketches, demos and fragments. Drag them around.", open: "Open the full lab", drag: "Drag", play: "Listen" },
  about: { more: "All links" },
  links: { cta: "All links at a glance" },
  footer: { legal: "Legal", imprint: "Imprint", privacy: "Privacy", terms: "Terms" },
  legal: { germanOnly: "This legal notice is only available in German.", back: "Back" },
  bio: { home: "Go to homepage" },
  notFound: { title: "Signal lost", text: "This page doesn't exist.", back: "Back home" },
};

const DICTS: Record<Locale, Dictionary> = { de, en };

export function getDictionary(lang: Locale): Dictionary {
  return DICTS[lang];
}
