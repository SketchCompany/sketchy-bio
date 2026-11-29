"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Release, Track } from "@prisma/client";
import { ArrowLeft, ChevronDown, ChevronUp, ExternalLink, Music, Plus, RefreshCw, Star, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { UploadField } from "./UploadField";
import { BiField, TranslateButton, enOf } from "./i18n-fields";
import {
  coverAccent, createTrack, deleteRelease, deleteTrack, reprocessTrack, saveRelease, saveTrack, trackStatuses,
} from "@/lib/actions/music";

export type ReleaseRow = Release & { tracks: Track[] };

const TYPES = [
  { v: "SINGLE", l: "Single" }, { v: "EP", l: "EP" }, { v: "ALBUM", l: "Album" }, { v: "MIXTAPE", l: "Mixtape" },
] as const;

const PLATFORMS = ["Spotify", "Apple Music", "YouTube Music", "SoundCloud", "Bandcamp", "Deezer", "Amazon Music", "Tidal", "Shop"];

export function ReleasesPanel({ releases }: { releases: ReleaseRow[] }) {
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const current = releases.find((r) => r.id === editing) ?? null;

  if (editing) {
    return <ReleaseEditor key={editing} release={current} onClose={() => setEditing(null)} onCreated={(id) => setEditing(id)} />;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Jedes Release bekommt eine eigene Seite unter <code>/music/…</code>. Unveröffentlichte Releases sind nur hier sichtbar.
        </p>
        <Button onClick={() => setEditing("new")}><Plus className="size-4" /> Neues Release</Button>
      </div>
      {releases.length === 0 ? (
        <div className="rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground">
          Noch keine Releases. Leg dein erstes an, dann kannst du Titel hochladen.
        </div>
      ) : (
        <ul className="divide-y rounded-lg border">
          {releases.map((r) => {
            const ready = r.tracks.filter((t) => t.audioStatus === "READY").length;
            return (
              <li key={r.id}>
                <button type="button" onClick={() => setEditing(r.id)} className="flex w-full items-center gap-4 p-3 text-left hover:bg-muted/50">
                  <span className="relative size-14 flex-none overflow-hidden rounded-md bg-muted" style={{ boxShadow: `0 0 0 2px ${r.accent}` }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {r.coverUrl ? <img src={r.coverUrl} alt="" className="size-full object-cover" /> : <Music className="m-auto mt-4 size-6 text-muted-foreground" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2 font-medium">
                      {r.title} {r.isFeatured && <Star className="size-3.5 fill-current text-amber-400" />}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {TYPES.find((t) => t.v === r.type)?.l} · {new Date(r.releaseDate).toLocaleDateString("de-DE")} · {r.tracks.length} Titel ({ready} streambar)
                    </span>
                  </span>
                  <span className={`rounded-full px-2 py-0.5 text-xs ${r.isPublished ? "bg-emerald-500/15 text-emerald-400" : "bg-muted text-muted-foreground"}`}>
                    {r.isPublished ? "Online" : "Entwurf"}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

type Link = { platform: string; url: string };

function ReleaseEditor({ release, onClose, onCreated }: { release: ReleaseRow | null; onClose: () => void; onCreated: (id: string) => void }) {
  const router = useRouter();
  const r = release;
  const [title, setTitle] = useState(r?.title ?? "");
  const [titleEn, setTitleEn] = useState(enOf(r?.en, "title"));
  const [slug, setSlug] = useState(r?.slug ?? "");
  const [type, setType] = useState<string>(r?.type ?? "SINGLE");
  const [date, setDate] = useState((r ? new Date(r.releaseDate) : new Date()).toISOString().slice(0, 10));
  const [coverUrl, setCoverUrl] = useState<string | null>(r?.coverUrl ?? null);
  const [accent, setAccent] = useState(r?.accent ?? "#C21A83");
  const [description, setDescription] = useState(r?.description ?? "");
  const [descriptionEn, setDescriptionEn] = useState(enOf(r?.en, "description"));
  const [credits, setCredits] = useState(r?.credits ?? "");
  const [creditsEn, setCreditsEn] = useState(enOf(r?.en, "credits"));
  const [links, setLinks] = useState<Link[]>(Array.isArray(r?.links) ? (r!.links as Link[]) : []);
  const [presaveUrl, setPresaveUrl] = useState(r?.presaveUrl ?? "");
  const [isPublished, setIsPublished] = useState(r?.isPublished ?? false);
  const [isFeatured, setIsFeatured] = useState(r?.isFeatured ?? false);
  const [saving, setSaving] = useState(false);

  async function onCover(url: string | null) {
    setCoverUrl(url);
    if (url) {
      const c = await coverAccent(url).catch(() => null);
      if (c) { setAccent(c); toast.message(`Akzentfarbe aus dem Cover übernommen: ${c}`); }
    }
  }

  async function save() {
    if (!title.trim()) return toast.error("Titel fehlt");
    setSaving(true);
    try {
      const res = await saveRelease(r?.id ?? null, {
        title, slug: slug || undefined, type, releaseDate: `${date}T12:00:00.000Z`, coverUrl, accent,
        description, credits, links: links.filter((l) => l.url.trim()), presaveUrl: presaveUrl || null,
        isPublished, isFeatured, en: { title: titleEn, description: descriptionEn, credits: creditsEn },
      });
      setSlug(res.slug);
      toast.success("Release gespeichert");
      router.refresh();
      if (!r) onCreated(res.id);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Speichern fehlgeschlagen");
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!r || !confirm(`„${r.title}“ mit allen Titeln und Audiodateien löschen? Das lässt sich nicht rückgängig machen.`)) return;
    await deleteRelease(r.id);
    toast.success("Release gelöscht");
    router.refresh();
    onClose();
  }

  const setLink = (i: number, p: Partial<Link>) => setLinks((ls) => ls.map((l, j) => (j === i ? { ...l, ...p } : l)));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="ghost" size="sm" onClick={onClose}><ArrowLeft className="size-4" /> Alle Releases</Button>
        <div className="flex items-center gap-2">
          {r?.isPublished && (
            <a href={`/music/${r.slug}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
              Ansehen <ExternalLink className="size-3.5" />
            </a>
          )}
          <TranslateButton pairs={[
            { de: title, en: titleEn, setEn: setTitleEn },
            { de: description, en: descriptionEn, setEn: setDescriptionEn },
            { de: credits, en: creditsEn, setEn: setCreditsEn },
          ]} />
          <Button onClick={save} disabled={saving}>{saving ? "Speichere…" : r ? "Speichern" : "Anlegen"}</Button>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-[220px_1fr]">
        <div className="space-y-3">
          <div className="aspect-square overflow-hidden rounded-lg border bg-muted" style={{ boxShadow: `0 10px 40px -12px ${accent}` }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {coverUrl && <img src={coverUrl} alt="Cover" className="size-full object-cover" />}
          </div>
          <UploadField label="Cover (quadratisch, ≥ 1400 px)" value={coverUrl} onChange={onCover} />
          <div className="space-y-1.5">
            <Label htmlFor="accent">Akzentfarbe</Label>
            <div className="flex items-center gap-2">
              <input id="accent" type="color" value={accent} onChange={(e) => setAccent(e.target.value)} className="h-9 w-12 cursor-pointer rounded border bg-transparent" />
              <Input value={accent} onChange={(e) => setAccent(e.target.value)} className="font-mono" />
            </div>
            <p className="text-xs text-muted-foreground">Färbt das Player-Display und die Release-Seite.</p>
          </div>
        </div>

        <div className="space-y-5">
          <BiField label="Titel" de={title} en={titleEn} onDe={setTitle} onEn={setTitleEn} />
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label>Typ</Label>
              <Select value={type} onValueChange={(v) => v && setType(v)}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>{TYPES.map((t) => <SelectItem key={t.v} value={t.v}>{t.l}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="rdate">Release-Datum</Label>
              <Input id="rdate" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="slug">URL</Label>
              <Input id="slug" value={slug} placeholder="automatisch aus dem Titel" onChange={(e) => setSlug(e.target.value)} />
            </div>
          </div>
          <div className="flex flex-wrap gap-6 rounded-lg border p-3">
            <label className="flex items-center gap-2 text-sm"><Switch checked={isPublished} onCheckedChange={setIsPublished} /> Veröffentlicht (öffentlich sichtbar)</label>
            <label className="flex items-center gap-2 text-sm"><Switch checked={isFeatured} onCheckedChange={setIsFeatured} /> Als „Neuestes Release“ hervorheben</label>
          </div>
          <BiField label="Beschreibung / Story (Markdown)" multiline rows={6} de={description} en={descriptionEn} onDe={setDescription} onEn={setDescriptionEn}
            hint="Die erste Zeile erscheint als Teaser auf der Startseite. Gut für Google: 2–4 Sätze zur Entstehung des Releases." />

          <div className="space-y-2">
            <Label>Streaming- & Shop-Links</Label>
            {links.map((l, i) => (
              <div key={i} className="flex gap-2">
                <Input list="sk-platforms" value={l.platform} placeholder="Plattform" className="w-40" onChange={(e) => setLink(i, { platform: e.target.value })} />
                <Input value={l.url} placeholder="https://…" onChange={(e) => setLink(i, { url: e.target.value })} />
                <Button variant="ghost" size="icon" onClick={() => setLinks((ls) => ls.filter((_, j) => j !== i))} aria-label="Link entfernen"><Trash2 className="size-4" /></Button>
              </div>
            ))}
            <datalist id="sk-platforms">{PLATFORMS.map((p) => <option key={p} value={p} />)}</datalist>
            <Button variant="outline" size="sm" onClick={() => setLinks((ls) => [...ls, { platform: "", url: "" }])}><Plus className="size-4" /> Link</Button>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="presave">Pre-Save-Link (solange das Datum in der Zukunft liegt)</Label>
            <Input id="presave" value={presaveUrl} placeholder="https://…" onChange={(e) => setPresaveUrl(e.target.value)} />
          </div>
          <BiField label="Credits (Markdown)" multiline rows={3} de={credits} en={creditsEn} onDe={setCredits} onEn={setCreditsEn} placeholder="Produziert von … · Mix: … · Master: …" />
        </div>
      </div>

      {r ? <TrackList release={r} /> : <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">Nach dem Anlegen kannst du hier Titel und Audiodateien hinzufügen.</p>}

      {r && (
        <div className="flex justify-end border-t pt-4">
          <Button variant="destructive" onClick={remove}><Trash2 className="size-4" /> Release löschen</Button>
        </div>
      )}
    </div>
  );
}

const STATUS: Record<string, { label: string; cls: string }> = {
  NONE: { label: "Keine Audiodatei", cls: "bg-muted text-muted-foreground" },
  PROCESSING: { label: "Wird verarbeitet…", cls: "bg-amber-500/15 text-amber-400" },
  READY: { label: "Streambar", cls: "bg-emerald-500/15 text-emerald-400" },
  FAILED: { label: "Fehler", cls: "bg-red-500/15 text-red-400" },
};

function TrackList({ release }: { release: ReleaseRow }) {
  const router = useRouter();
  const tracks = useMemo(() => [...release.tracks].sort((a, b) => a.number - b.number), [release.tracks]);
  const [newTitle, setNewTitle] = useState("");
  const processing = tracks.filter((t) => t.audioStatus === "PROCESSING").map((t) => t.id);

  // Poll while an encode is running, then refresh once it settles.
  useEffect(() => {
    if (processing.length === 0) return;
    const id = setInterval(async () => {
      const st = await trackStatuses(processing).catch(() => []);
      if (st.some((s) => s.audioStatus !== "PROCESSING")) router.refresh();
    }, 3000);
    return () => clearInterval(id);
  }, [processing.join(","), router]); // eslint-disable-line react-hooks/exhaustive-deps

  async function add() {
    await createTrack(release.id, newTitle);
    setNewTitle("");
    router.refresh();
  }

  return (
    <section className="space-y-3">
      <div>
        <h3 className="font-medium">Titel</h3>
        <p className="text-xs text-muted-foreground">
          Lade MP3, WAV, FLAC, AIFF oder M4A hoch (max. 95 MB; große WAVs am besten als FLAC exportieren). Der Server wandelt sie in einen verschlüsselten Stream um, die Originaldatei ist öffentlich nie erreichbar.
        </p>
      </div>
      <ul className="space-y-2">
        {tracks.map((t) => <TrackRow key={t.id} t={t} />)}
      </ul>
      <div className="flex gap-2">
        <Input value={newTitle} placeholder="Titel des neuen Tracks" onChange={(e) => setNewTitle(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} />
        <Button variant="outline" onClick={add}><Plus className="size-4" /> Titel</Button>
      </div>
    </section>
  );
}

function TrackRow({ t }: { t: Track }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState(t.title);
  const [titleEn, setTitleEn] = useState(enOf(t.en, "title"));
  const [number, setNumber] = useState(t.number);
  const [lyrics, setLyrics] = useState(t.lyrics ?? "");
  const [lyricsEn, setLyricsEn] = useState(enOf(t.en, "lyrics"));
  const [isrc, setIsrc] = useState(t.isrc ?? "");
  const [progress, setProgress] = useState<number | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const st = STATUS[t.audioStatus];

  async function save() {
    try {
      await saveTrack(t.id, { title, number, lyrics, isrc, en: { title: titleEn, lyrics: lyricsEn } });
      toast.success("Titel gespeichert");
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Fehler");
    }
  }

  function upload(f: File) {
    if (f.size > 95 * 1024 * 1024) return toast.error("Datei ist größer als 95 MB");
    // XHR for upload progress; the body is the raw file.
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", `/api/upload/audio?trackId=${t.id}`);
    xhr.setRequestHeader("Content-Type", f.type || "audio/mpeg");
    xhr.upload.onprogress = (e) => e.lengthComputable && setProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      setProgress(null);
      if (xhr.status >= 200 && xhr.status < 300) { toast.success("Hochgeladen, wird jetzt verarbeitet"); router.refresh(); }
      else toast.error(JSON.parse(xhr.responseText || "{}").error || "Upload fehlgeschlagen");
    };
    xhr.onerror = () => { setProgress(null); toast.error("Upload fehlgeschlagen"); };
    setProgress(0);
    xhr.send(f);
  }

  return (
    <li className="rounded-lg border">
      <div className="flex flex-wrap items-center gap-3 p-2.5">
        <Input type="number" min={1} value={number} onChange={(e) => setNumber(Number(e.target.value) || 1)} className="w-16" aria-label="Nummer" />
        <Input value={title} onChange={(e) => setTitle(e.target.value)} className="min-w-40 flex-1" aria-label="Titel" />
        <span className={`rounded-full px-2 py-0.5 text-xs ${st.cls}`} title={t.audioError ?? undefined}>
          {progress !== null ? `Upload ${progress} %` : st.label}
          {t.audioStatus === "READY" && t.durationSec ? ` · ${Math.floor(t.durationSec / 60)}:${String(t.durationSec % 60).padStart(2, "0")}` : ""}
        </span>
        <Button variant="outline" size="sm" disabled={progress !== null || t.audioStatus === "PROCESSING"} onClick={() => file.current?.click()}>
          <Upload className="size-4" /> {t.audioStatus === "NONE" ? "Audio" : "Ersetzen"}
        </Button>
        {(t.audioStatus === "FAILED" || t.audioStatus === "PROCESSING") && (
          <Button variant="ghost" size="icon" title="Erneut verarbeiten" onClick={async () => { await reprocessTrack(t.id).catch((e) => toast.error(e.message)); router.refresh(); }}>
            <RefreshCw className="size-4" />
          </Button>
        )}
        <Button variant="ghost" size="icon" onClick={() => setOpen((o) => !o)} aria-label="Details">{open ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}</Button>
        <Button variant="ghost" size="icon" aria-label="Titel löschen" onClick={async () => {
          if (!confirm(`„${t.title}“ und seine Audiodatei löschen?`)) return;
          await deleteTrack(t.id); router.refresh();
        }}><Trash2 className="size-4" /></Button>
        <input ref={file} type="file" hidden accept="audio/mpeg,audio/wav,audio/x-wav,audio/flac,audio/x-flac,audio/aiff,audio/x-aiff,audio/mp4,audio/x-m4a,.mp3,.wav,.flac,.aif,.aiff,.m4a"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ""; }} />
      </div>
      {t.audioStatus === "FAILED" && t.audioError && <p className="px-3 pb-2 text-xs text-red-400">{t.audioError}</p>}
      {open && (
        <div className="space-y-4 border-t p-3">
          <BiField label="Titel" de={title} en={titleEn} onDe={setTitle} onEn={setTitleEn} />
          <BiField label="Songtext" multiline rows={5} de={lyrics} en={lyricsEn} onDe={setLyrics} onEn={setLyricsEn} />
          <div className="space-y-1.5">
            <Label>ISRC (optional, hilft Google beim Zuordnen)</Label>
            <Input value={isrc} onChange={(e) => setIsrc(e.target.value.toUpperCase())} placeholder="DEXX12600001" className="w-56 font-mono" />
          </div>
          <div className="flex justify-end gap-2">
            <TranslateButton pairs={[{ de: title, en: titleEn, setEn: setTitleEn }, { de: lyrics, en: lyricsEn, setEn: setLyricsEn }]} />
            <Button size="sm" onClick={save}>Titel speichern</Button>
          </div>
        </div>
      )}
      {!open && (title !== t.title || number !== t.number) && (
        <div className="flex justify-end border-t p-2"><Button size="sm" onClick={save}>Speichern</Button></div>
      )}
    </li>
  );
}
