# Sketchy: Von der Link-in-Bio zur Künstler-Homepage

## Context
Bisher ist `/` eine reine Link-in-Bio-Seite: ein Bento-Grid mit Tiles aus der DB, ein Profil, Theme-Tokens und Rechtstexte (Next 16, Prisma 6, Auth.js, PM2 auf einem Pi 4 mit 4 GB hinter einem Cloudflare Tunnel).

Ziel ist eine richtige Homepage für einen Indie-Musiker:
- Hero mit einem interaktiven 3D-MP3-Player, der eigene Musik streamt
- darunter die Abschnitte *Neuestes Release*, *Diskografie*, *Videos* und ein experimenteller Bereich
- eine Unterseite pro Release
- die Link-in-Bio zieht nach `/bio` um
- deutlich besseres SEO
- zweisprachig (DE/EN) mit kostenloser Auto-Übersetzung im CMS
- ein übersichtliches CMS für alle Inhalte

Farben und Schriften bleiben: die `--sk-*`-Tokens, Instrument Serif, Roboto Serif und Geist Mono.

Entscheidungen des Users:
- **Musik als eigener Stream:** verschlüsseltes HLS mit kurzlebigen Links, kein Spotify. Hinweis an den User: Ein Mitschnitt per Aufnahme ist nie ganz zu verhindern.
- **Abschnitte:** Neuestes Release, Diskografie, Videos und etwas Experimentelles. Live/Shows entfallen.
- **Sprachen:** DE und EN. Auto-Übersetzung nur, wenn sie gut und kostenlos ist.

Meine Entscheidungen (der User kann sie korrigieren):
- 3D mit React Three Fiber und einem im Code modellierten Player, ohne fremde Modelldatei.
- Übersetzung mit der DeepL API Free (500.000 Zeichen im Monat gratis; Account und Key legt der User selbst an). Ohne Key ist der Übersetzen-Button ausgeblendet.
- Der experimentelle Bereich heißt „Lab / Sketchbook“: eine Pinnwand mit Fragmenten, die man ziehen kann.

## Approaches (kurz)
- **3D:** R3F mit prozeduralem Modell (gewählt: echtes 3D, Display als CanvasTexture, kein Asset nötig). Alternativen: reines CSS-3D (leichter, aber kein echtes Drehen und keine Lichtreflexe) oder Spline/GLB (schwere Runtime, Modell müsste extern gebaut werden).
- **Stream:** HLS AES-128 aus ffmpeg auf dem Pi, mit HMAC-Tokens (gewählt). Alternativen: MP3 progressiv (per Rechtsklick ladbar) oder Widevine/DRM (kostenpflichtig und für den Pi Overkill).
- **i18n:** Segment `app/[lang]` laut `node_modules/next/dist/docs/01-app/02-guides/internationalization.md`. DE liegt ohne Präfix unter `/…` (der Proxy schreibt intern auf `/de/…` um), EN liegt unter `/en/…`. Es gibt keinen Auto-Redirect nach Browsersprache, das ist besser fürs Crawling; stattdessen gibt es einen Sprachumschalter und `hreflang`.

---

## Phase 0: Pi-Repo aufräumen
Die lokale `DEPLOY.md` auf dem Pi ist **aktueller** als die im Repo: Cloudflare Tunnel statt Nginx, Port 3008, Warnung vor `db:seed`, Deploy als User `sketchy`, Maintenance-Timer.
1. Den Inhalt per `ssh pi 'cat …/DEPLOY.md'` ins lokale Repo übernehmen. `nginx.conf.example` als veraltet markieren oder entfernen. In `.env.example` `UPLOAD_DIR="public/uploads"` setzen.
2. Commit `docs(deploy): DEPLOY.md auf Cloudflare-Tunnel-Setup des Pi aktualisieren` und pushen.
3. Auf dem Pi die lokale Änderung verwerfen (sie steckt dann im Commit), Upstream setzen und pullen:
   `git checkout -- DEPLOY.md && git branch --set-upstream-to=origin/main main && git pull --ff-only`
4. `.claude/settings.local.json` auf dem Pi in `.git/info/exclude` eintragen.

## Phase 1: Fundament (Routing, i18n, SEO-Basis)
- **Routen:** Alles Öffentliche zieht nach `src/app/[lang]/`. Die Admin- und API-Routen bleiben außerhalb. Root-Layout in `[lang]/layout.tsx` mit `<html lang={lang}>`, `generateStaticParams` → `de` und `en`.
  - `[lang]/page.tsx`: neue Homepage
  - `[lang]/bio/page.tsx`: die bisherige `page.tsx`, unverändert in die Komponente `BioPage` verschoben
  - `[lang]/music/page.tsx`: Diskografie
  - `[lang]/music/[slug]/page.tsx`: Release-Seite
  - `[lang]/lab/page.tsx`
  - Rechtsseiten unter `[lang]/impressum` usw. Der Inhalt bleibt Deutsch, die EN-Seite zeigt einen Hinweis.
- **`src/proxy.ts`:** Den bestehenden Admin-Auth-Matcher beibehalten. Zusätzlich Pfade ohne `/en` per `NextResponse.rewrite` auf `/de…` umschreiben; `/de/…` wird per 308 auf die präfixlose URL geleitet, damit es keinen doppelten Content gibt.
- **Wörterbücher:** `src/i18n/dictionaries/{de,en}.ts` für die UI-Texte. `getDictionary(lang)` mit `server-only`.
- **Übersetzte DB-Inhalte:** Deutsch bleibt in den bestehenden Spalten. Jedes übersetzbare Model bekommt `en Json?` mit denselben Feldnamen. Der Helper `loc(entity, "title", lang)` in `src/lib/i18n.ts` fällt auf DE zurück.
- **DeepL:** `src/lib/translate.ts` ruft `api-free.deepl.com` mit `DEEPL_API_KEY` auf. Die Server-Action `translateToEnglish(fields)` füllt nur leere EN-Felder bzw. überschreibt auf Wunsch. Danach kann man alles im CMS nachbearbeiten.
- **SEO (`src/lib/seo.ts` erweitern):**
  - pro Seite `generateMetadata` mit `alternates.canonical` und `alternates.languages` (de, en, x-default)
  - Open-Graph-Locale passend zur Sprache
  - Title und Description pro Seite
- **JSON-LD** laut `node_modules/next/dist/docs/01-app/02-guides/json-ld.md`, über die Komponente `src/components/seo/JsonLd.tsx`:
  - `MusicGroup` bzw. `Person` mit `sameAs` aus den socialLinks, dazu `WebSite` auf der Home
  - `MusicAlbum` bzw. `MusicRecording` (byArtist, datePublished, image, track mit ItemList) und `BreadcrumbList` auf den Release-Seiten
  - `VideoObject` bei den Videos
- **`sitemap.ts` dynamisch:** alle Seiten × Sprachen mit `alternates.languages`, Releases mit `lastModified` und Cover-Bildern.
- **`robots.ts`:** zusätzlich `/api` sperren.
- **`opengraph-image.tsx`:** für die Home und jedes Release, über `next/og`, mit Cover, Titel und Theme-Farben.
- **Google-Verifikation:** Feld `googleSiteVerification` in Profil/SEO, geht in `metadata.verification`.
- **Semantik und Web Vitals:**
  - genau ein `h1` pro Seite
  - der Hero rendert per SSR Künstlername, aktuellen Track und Links als echtes HTML, das 3D lädt erst danach
  - `next/image` mit `sizes` für alle Covers

## Phase 2: Datenmodell und CMS
**Prisma-Migration** (neue Models, bestehende bleiben):
- `Release`: slug (unique), type (SINGLE/EP/ALBUM/MIXTAPE), title, releaseDate, coverUrl, accent (wird beim Cover-Upload über `sharp().stats().dominant` vorbelegt, ist editierbar), description (Text, Markdown), credits, links (Json `[{platform,url}]`), isPublished, isFeatured, order, en Json?
- `Track`: releaseId, number, title, durationSec, lyrics?, isrc?, audio-Status (NONE/PROCESSING/READY/FAILED), audioError?, inHero (bool), heroOrder, en Json?
- `Video`: youtubeUrl, title, releaseId?, order, isActive, en Json?
- `LabItem`: kind (NOTE/IMAGE/SNIPPET), text?, mediaUrl?, trackId? (SNIPPET spielt über den Stream), x, y, rotation, isActive, en Json?
- `Profile`:
  - neu: `homeSections` (Json, Reihenfolge und Sichtbarkeit von latest/discography/videos/lab/about/links), `googleSiteVerification`, `en` Json?
  - Tiles bekommen ebenfalls `en Json?` für die `/bio`-Texte

**CMS neu gegliedert** (`src/components/admin/Dashboard.tsx`): Statt der Tabs gibt es eine linke Sidebar, auf Mobile ein Dropdown. Die Bereiche:
1. **Startseite:** Abschnitte per Drag sortieren und ein-/ausschalten. *Hero-Playlist:* Tracks mit Status READY ankreuzen und sortieren.
2. **Releases:** Liste mit Cover, Status und Datum, daneben ein Editor mit den Sektionen *Basis*, *Links*, *Tracks* und *Texte*. Bei den Tracks lädt man die Audiodatei hoch und sieht Fortschritt und Verarbeitungsstatus.
3. **Videos**
4. **Lab:** die Pinnwand direkt im Admin per Drag positionieren.
5. **Bio-Seite:** das bestehende `TilesPanel`
6. **Profil & SEO:** das bestehende `ProfileForm` plus Verifikation
7. **Aussehen:** das bestehende `ThemeEditor`
8. **Rechtliches**

Jedes Formular mit übersetzbaren Feldern bekommt den Umschalter `DE | EN` und den Button „Ins Englische übersetzen“. Neue Server-Actions kommen nach `src/lib/actions/*.ts`, mit Zod und `revalidatePath`. Das Muster der bestehenden `src/lib/actions.ts` wird wiederverwendet.

## Phase 3: Geschützter Audio-Stream
- **Upload** `POST /api/upload/audio`:
  - nur mit Admin-Session
  - mp3, wav, flac, aiff und m4a
  - Limit 95 MB, weil der Cloudflare-Free-Plan 100 MB Request-Body erlaubt. Größere WAVs vorher als FLAC exportieren, das steht als Hinweis im UI.
  - Speicherort `storage/audio/<trackId>/source.<ext>`, **außerhalb von `public/`** und git-ignoriert, Pfad über die env `AUDIO_DIR`
- **Transcode** `src/lib/audio/transcode.ts`:
  - `ffmpeg` (5.1 auf dem Pi vorhanden) als Child-Prozess, maximal einer gleichzeitig (einfache In-Process-Queue), danach Status-Update in der DB
  - erzeugt AAC 192k als HLS mit 6-s-Segmenten und `-hls_key_info_file`, mit einem zufälligen 16-Byte-Key pro Track
  - ermittelt `durationSec` per ffprobe
  - der Key liegt in `storage/audio/<id>/key.bin`
- **Auslieferung** (Route Handlers, `runtime = "nodejs"`):
  - `POST /api/stream/[trackId]/session` liefert ein HMAC-Token (`AUTH_SECRET`, trackId, Ablauf nach 15 min). Pro IP gibt es ein simples In-Memory-Rate-Limit.
  - `GET /api/stream/[trackId]/index.m3u8?t=` prüft das Token und schreibt die Playlist so um, dass jedes Segment und die Key-URI das Token tragen.
  - `GET /api/stream/[trackId]/key?t=` liefert die 16 Byte nur mit gültigem Token und `Sec-Fetch-Site: same-origin`, Header `Cache-Control: no-store`.
  - `GET /api/stream/[trackId]/seg/[n]?t=` streamt das verschlüsselte Segment.
- **Client:**
  - `hls.js` (Safari bzw. iOS nutzt natives HLS)
  - kein `<audio controls>`, kein Download-Attribut, Kontextmenü am Player deaktiviert
  - Media Session API für Steuerung auf dem Sperrbildschirm
  - WebAudio-`AnalyserNode` für den Visualizer; wenn er stumm bleibt (manche iOS-Fälle), gibt es eine synthetische Animation

## Phase 4: 3D-MP3-Player-Hero
- **Globaler Player-Zustand:** `src/components/player/PlayerProvider.tsx`, ein Client-Context im `[lang]/layout.tsx` mit Queue, aktuellem Track, play/pause/next/prev/seek/volume und analyser. So läuft die Musik bei Navigation weiter. Sobald der Hero aus dem Blick scrollt oder man auf einer Unterseite ist, erscheint eine schlanke **Mini-Player-Leiste** unten.
- **Hero** (`src/components/home/Hero.tsx`):
  - per SSR ein Poster: CSS/SVG-Silhouette des Players in gleicher Größe, ohne CLS. Dazu `h1` Künstlername, Kicker und der aktuelle Release-Titel.
  - Danach lädt `next/dynamic(() => import("./PlayerScene"), { ssr: false })`, sobald der Browser idle ist.
  - Ohne WebGL oder bei `prefers-reduced-motion` bleibt ein voll bedienbarer 2D-Player mit denselben Buttons.
- **Modell** (`src/components/player3d/`), mit `three`, `@react-three/fiber` und `@react-three/drei`:
  - eigenständiges 2000er-MP3-Player-Design, **kein** iPod-Klon und kein Click-Wheel
  - Körper aus `RoundedBox` in lackiertem Plastik mit `MeshPhysicalMaterial` und Clearcoat, Farbe aus den Theme-Tokens (pinkDeep/violet)
  - versenktes, farbiges Display oben, darunter ein Steuerkreuz mit 4 Tasten und Mitteltaste
  - an der Seite eine Lautstärkewippe und ein Hold-Schalter, dazu eine Trageschlaufe
- **Display:** eine `CanvasTexture`, die ein 2D-Canvas zeichnet, emissiv. Inhalt:
  - Statuszeile mit Batterie-Icon und Uhr
  - Cover, Titel und Release
  - Fortschrittsbalken mit Zeit und Visualizer-Balken
  - die Ansicht MENU mit scrollbarer Trackliste
  - Farben aus dem `accent` des Releases
- **Tasten** (alle funktional): oben = MENU, Mitte = Play/Pause bzw. im Menü Auswählen, links/rechts = Prev/Next (halten spult), unten = Shuffle/Repeat, Wippe = Lautstärke, Hold = sperrt die Tasten und zeigt ein Schloss im Display.
  - Gedrückt federt die Taste per Spring (Mesh-Translation) und gibt `navigator.vibrate(8)`.
  - Jede Taste hat einen unsichtbaren, größeren Hit-Mesh; auf Mobile mindestens 48 px projiziert.
- **Bewegung:**
  - Desktop: Der Player neigt sich gedämpft zur Maus, maximal ±20°.
  - Ziehen dreht frei mit Trägheit und federt dann zurück.
  - Mobile: horizontales Wischen am Gehäuse dreht ihn. `touch-action: pan-y`, damit man vertikal weiter scrollen kann.
  - leichtes Idle-Schweben
- **Layout:** zentriert, etwa 8 % über der Mitte.
  - Desktop: etwa 62 svh hoch
  - Mobile: etwa 88 vw breit und bis 72 svh hoch, die Kamera rückt näher
- **Performance:**
  - `frameloop="demand"` und rendern nur bei Bewegung oder Wiedergabe
  - Pausieren außerhalb des Viewports (IntersectionObserver)
  - `dpr` begrenzt auf [1, 2]
- **Zugänglichkeit:** Über dem Canvas liegen echte `<button>`-Elemente (visuell versteckt, fokussierbar) mit `aria-label`. Tastatur: Leertaste = Play, Pfeiltasten = Prev/Next und Lautstärke. Eine Live-Region kündigt den Track an.

## Phase 5: Seiten und Abschnitte
Vorbilder sind Struktur und Interaktion typischer Indie-Künstlerseiten (Bandcamp-Profile, Labelseiten, Microsites zu Releases) bei unverändertem Look.
- **Neuestes Release:** großes Cover mit Akzent-Glow, Typ und Datum, „Jetzt anhören“ (spielt im globalen Player) und Plattform-Buttons. Liegt das Datum in der Zukunft, zeigt es einen Countdown und „Pre-Save“.
- **Diskografie:** Raster mit Filter (Alle, Singles, EPs, Alben). Beim Hover kippt das Cover leicht in 3D und zeigt einen Play-Button; der Klick führt zu `/music/<slug>`.
- **Videos:** horizontale Reihe mit Scroll-Snap und Klick-zum-Laden-Facade. Dafür `EmbedFacade` aus `src/components/public/EmbedFacade.tsx` wiederverwenden.
- **Lab / Sketchbook** (der experimentelle Teil): eine Pinnwand mit Notizen, Skizzen und Demo-Schnipseln, die man ziehen und anwerfen kann (`motion`, schon installiert). Die Schnipsel spielen über den geschützten Stream. Es gibt eine Kurzfassung auf der Home und die volle Fassung unter `/lab`.
- **About:** kurze Bio und ein Link zu `/bio`.
- **Links:** CTA zu `/bio` und die Social-Chips.
- **Release-Seite `/music/[slug]`:**
  - Cover-Hero mit Akzentfarbe
  - Trackliste mit Play pro Track
  - Streaming-Buttons
  - Beschreibung, Credits, Lyrics (Accordion), verknüpftes Video
  - Navigation zum vorherigen/nächsten Release
  - JSON-LD und OG-Bild
- **Navigation:** Topbar mit Logo, Music, Videos, Lab, Bio und DE/EN. Auf Mobile ein Vollbild-Menü. Die bestehenden `.sk-*`-Klassen werden wiederverwendet bzw. erweitert.

## Phase 6: Abschluss
- Den Design-Doc als `docs/superpowers/specs/2026-11-29-homepage-design.md` committen.
- `DEPLOY.md` ergänzen:
  - `AUDIO_DIR` und `DEEPL_API_KEY` in der `.env`
  - Ordner `storage/audio` anlegen (Owner `sketchy`) und ins Backup aufnehmen
  - `npm ci` und `db:deploy` beim Update
- **Neue Abhängigkeiten:** `three`, `@react-three/fiber`, `@react-three/drei`, `hls.js` und `sharp` (jetzt explizit).

## Verifikation
1. `npx tsc --noEmit`, `npm run lint` und `npm run build` laufen fehlerfrei.
2. Dev-Server im Browser (claude-in-chrome):
   - `/`, `/en`, `/bio`, `/music`, `/music/<slug>` und `/lab` laden.
   - `/de/bio` leitet per 308 auf `/bio`.
   - `lang` und hreflang stimmen im HTML.
3. Admin:
   - Release mit Cover und Track anlegen, Audio hochladen, bis der Status READY ist.
   - Den Track zur Hero-Playlist hinzufügen und mit DeepL übersetzen (falls ein Key vorhanden ist).
4. Player:
   - Alle Tasten testen, Maus-Tilt, Drag-Rotation und Mini-Player beim Navigieren.
   - Im Network-Tab nur `.m3u8` und verschlüsselte Segmente; ein Key-Request ohne Token liefert 403, ein abgelaufenes Token 403.
5. Mobile: Ansicht mit 390 px (iframe-Methode wie zuvor). Player groß, Tasten treffsicher, vertikales Scrollen funktioniert.
6. SEO:
   - JSON-LD per Rich-Results-Test-Syntax geprüft (lokal mit `schema-dts`-Typen bzw. manuell)
   - `/sitemap.xml` und `/robots.txt` stimmen
   - Lighthouse SEO und Best Practices ≥ 95, LCP-Element ist das SSR-Poster bzw. `h1`
7. Deploy auf den Pi laut neuer DEPLOY.md mit `npm ci`, `db:deploy`, `build:pi` und `pm2 reload`. Danach Live-Smoke-Test.
