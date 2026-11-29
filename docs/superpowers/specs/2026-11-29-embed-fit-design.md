# Embeds: Größe, Blocker, Konsolenfehler + Header/Mobile-Feinschliff

## Context
Auf der Live-Seite (Pi, `/var/www/html/sketchy`, PM2 `sketchy-bio`) gibt es mehrere Probleme:
- Der untitled.stream-Tile (`EMBED`, `https://untitled.stream/embed/g0BYTdltzkL7`) wird auf die Startseite umgeleitet, und die sendet `X-Frame-Options: sameorigin`. Der Browser blockt das Fenster. Das legt untitled.stream fest; wir können es nicht umgehen. **Entscheidung des Nutzers:** Beim Speichern prüfen, ob Einbetten erlaubt ist. Wenn nicht: Warnung im Admin und Darstellung als Link-Karte.
- Spotify (2×2 = 346px hoch) und andere Player passen nicht in die Kachel. Der Spotify-Player kennt nur feste Höhen (152 kompakt / 352 groß), der Rest bleibt leer. Der leere Rest ist **weiß**, weil `layout.tsx` `colorScheme: "dark"` setzt: Dokumente im iframe mit anderem color-scheme bekommen dann eine deckende weiße Fläche.
- Konsolenwarnung „Allow attribute will take precedence over 'allowfullscreen'“: Unser iframe setzt `allow="…fullscreen…"` **und** `allowFullScreen`.
- Überschriften-Kacheln sind kursiv und haben unten zu viel Abstand. Auf Mobile sollen alle Kacheln etwas höher werden.

Nicht von uns behebbar (kommt aus fremden Player-Skripten bzw. dem Adblocker des Besuchers), wird nur erklärt: doubleclick `ERR_BLOCKED_BY_CLIENT` (Adblocker), Spotify `social-connect 404` und die „robustness level“-Meldung (Spotify-intern), `unload is not allowed` (SoundCloud-Widget), `ErrorCollector`/`initing HTMLEmbeddedPlayer3` (Bandcamp-Logs), `user not opted in` (Tracker-Info).

## Approaches (Embed-Größe)
1. **Gewählt: Fit-to-tile mit nativen Player-Höhen + Skalierung.** Eine ResizeObserver-Box misst die Kachel. Bei Playern mit festen Höhen (Spotify, Apple Music, Bandcamp, generische iframes mit width/height) wird die nächstpassende native Höhe gewählt und das iframe per `transform: scale()` exakt auf die Kachel skaliert. Flüssige Player (YouTube, SoundCloud visual) füllen einfach 100 %.
2. Nur `color-scheme`-Fix: Das Weiß verschwindet, aber leere Flächen bleiben.
3. Kachelgröße an den Player anpassen: Das würde das Bento-Layout des Admins überschreiben, deshalb verworfen.

## Änderungen

### 1. `src/lib/embeds.ts`: Provider-Profil
- Neue Funktion `embedProfile(type, url)` → `{ src, mode: "fill" | "snap", heights?: number[], ratio?: number }`:
  - SPOTIFY: snap `[152, 352]`
  - APPLE_MUSIC: snap `[175, 450]`
  - Bandcamp (`bandcamp.com/EmbeddedPlayer`, auch als EMBED): snap gemäß `size=`-Parameter (large+artwork=small ≈ 120 / large ≈ 470). Werte beim Bauen im Browser verifizieren.
  - YOUTUBE / SOUNDCLOUD: fill
  - EMBED generisch: Hat das Snippet width/height (`iframeAspectRatio`, gibt es schon), wird mit diesem Seitenverhältnis gefittet, sonst fill. Bekannte Provider-URLs im EMBED (youtube.com/embed → nocookie, spotify) über die vorhandenen Helfer normalisieren.
- `embedSrc` bleibt als dünne Hülle bestehen.

### 2. `src/components/public/EmbedFacade.tsx`
- `allowFullScreen` entfernen (behebt die Konsolenwarnung).
- iframe-Stil `colorScheme: "normal"`, `background: "transparent"` (kein Weiß mehr).
- Neue Props `mode/heights/ratio`. Ein ResizeObserver misst den Container (W×H). Bei snap wird die native Höhe `s` gewählt, deren Verhältnis zu H am nächsten liegt. Dann `scale = H/s`, iframe `width: W/scale`, `height: s`, `transform: scale(scale)`, `transform-origin: 0 0`. Liegt die Skalierung außerhalb von 0,7–1,4, wird stattdessen gefüllt. Lazy-Load per IntersectionObserver bleibt.

### 3. Einbettbarkeits-Prüfung (Link-Karte + Admin-Warnung)
- `src/lib/embeds.ts` (server-only Helfer, z. B. `src/lib/embed-check.ts`): `checkFrameable(src)` macht einen `fetch` mit Redirects, Timeout 5 s, und liest `X-Frame-Options` (DENY/SAMEORIGIN) und `Content-Security-Policy frame-ancestors`. Ergebnis: `"ok" | "blocked" | "unknown"`. Ein Cloudflare-Challenge (`cf-mitigated: challenge`) oder ein Timeout gilt als `unknown`, dann wird nicht blockiert.
- `src/lib/actions.ts` `createTile`/`updateTile`: Für Embed-Typen das Ergebnis in `style.embed` speichern, ohne Migration, weil `style` freies JSON ist. Darauf achten, dass `resolveTileStyle` (`src/lib/tile-style.ts`) das Feld nicht verwirft. Den Status an den Dialog zurückgeben.
- `src/components/admin/TileDialog.tsx`: Bei `blocked` einen Toast/Hinweis anzeigen: „Diese Seite erlaubt kein Einbetten – wird als Link-Karte angezeigt. Hol dir in der Quell-Plattform den Embed-Code bzw. stell das Projekt öffentlich.“
- `src/components/public/BentoGrid.tsx` `EmbedTile`: Bei `style.embed === "blocked"` wird `LinkTile` mit Provider-Icon gerendert. Die Link-Ziel-URL ist die Seiten-URL (`/embed/` entfernt, sofern erkennbar).
- Bestehender untitled.stream-Tile: Nach dem Deploy einmal im Admin neu speichern, oder per kleinem Einmal-Skript prüfen und das Flag setzen.

### 4. `src/app/globals.css`
- `.sk-headtile h3`: `font-style: italic` entfernen (→ normal).
- `.sk-headtile`: `justify-content: flex-end; padding-bottom: 0`, `.sk-rule` `margin-top: 6px`. So rückt die Überschrift an den Inhalt darunter und der Abstand nach unten wird kleiner. Die Grid-Zeile bleibt gleich, damit das Admin-Layout unverändert gilt.
- Mobile: `@media (max-width: 860px)` `grid-auto-rows: minmax(176px, auto)` (vorher 150), `@media (max-width: 480px)` `minmax(180px, auto)` (vorher 146), also ca. +20 %. Die Embed-Fit-Logik passt sich automatisch an.

### 5. Doku
- Nach der Freigabe diesen Plan als `docs/superpowers/specs/2026-11-29-embed-fit-design.md` committen.

## Verifikation
- `npm run lint` und `npm run build`.
- Lokal `npm run dev` und im Browser (Chrome-Tool) die Startseite prüfen: Spotify 2×2 füllt die Kachel ohne Weiß, ebenso Bandcamp, SoundCloud und YouTube. Auf 1×1 und 2×1 prüfen, dazu bei 375px Breite (Mobile-Höhen). Die Konsole darf keine `allowfullscreen`-Warnung mehr zeigen.
- Admin: EMBED-Tile mit untitled.stream-URL speichern, dann erscheint die Warnung und die Startseite zeigt eine Link-Karte. Ein Bandcamp-Embed bleibt `ok`.
- Header-Kachel: nicht kursiv, geringerer Abstand nach unten.
- Deploy auf den Pi laut `DEPLOY.md` (`npm run build:pi`, PM2-Restart `sketchy-bio`), danach die Live-Seite über den Tunnel prüfen. Commit/Push/Deploy erst nach OK des Nutzers.

## Abweichungen bei der Umsetzung
- untitled.stream liefert Servern nur eine Cloudflare-Prüfseite → die automatische Prüfung ergibt dort `unknown`. Deshalb gibt es zusätzlich den manuellen Schalter **„Show as link card“** (`style.asLink`) im Tile-Dialog.
- Gespeichert wird statt eines Seitenverhältnisses die native Größe des eingefügten iframes (`style.native = {w,h}`), weil beim Speichern nur die `src` übrig bleibt.
- Snap-Player behalten exakt ihre native Höhe und werden zentriert; Bandcamp bekommt eine Mindestbreite von 300px, damit der Player bei schmalen Kacheln nicht in ein gedrängtes Layout kippt.
- Die Link-Karte verlinkt die Embed-URL direkt (X-Frame-Options gilt nur in Frames).
