"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { HomeBlock } from "@prisma/client";
import { ChevronDown, ChevronUp, Disc3, Pencil, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { blockIdOf, blockKey, HOME_SECTION_LABELS, isFixedKey, type HomeSections } from "@/lib/home-sections";
import { deleteHomeBlock, saveHome, saveHomeBlock } from "@/lib/actions/music";
import { BiField, TranslateButton, enOf } from "./i18n-fields";
import { UploadField } from "./UploadField";
import type { ReleaseRow } from "./ReleasesPanel";

/** A one-song release named like its song: don't repeat the title. */
const sameAsRelease = (t: { title: string; release: { title: string; tracks: unknown[] } }) =>
  t.release.tracks.length <= 1 && t.title.trim().localeCompare(t.release.title.trim(), undefined, { sensitivity: "base" }) === 0;

function move<T>(list: T[], i: number, d: -1 | 1): T[] {
  const j = i + d;
  if (j < 0 || j >= list.length) return list;
  const c = [...list];
  [c[i], c[j]] = [c[j], c[i]];
  return c;
}

export function HomePanel({ sections: initial, releases, blocks, about: aboutInit, aboutEn: aboutEnInit }: {
  sections: HomeSections; releases: ReleaseRow[]; blocks: HomeBlock[]; about: string; aboutEn: string;
}) {
  const router = useRouter();
  const [sections, setSections] = useState(initial);
  const [about, setAbout] = useState(aboutInit);
  const [aboutEn, setAboutEn] = useState(aboutEnInit);
  const [editing, setEditing] = useState<string | null>(null);
  const blockById = new Map(blocks.map((b) => [b.id, b]));
  const labelOf = (key: string) => {
    if (isFixedKey(key)) return HOME_SECTION_LABELS[key];
    const b = blockById.get(blockIdOf(key) ?? "");
    return b?.title.trim() || "Eigener Abschnitt (ohne Titel)";
  };

  async function addBlock() {
    try {
      const id = await saveHomeBlock(null, { title: "Neuer Abschnitt", body: "", buttonLabel: "" });
      setSections((ss) => [...ss, { key: blockKey(id), enabled: true }]);
      setEditing(id);
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Fehler");
    }
  }

  async function removeBlock(id: string) {
    if (!confirm("Diesen Abschnitt löschen?")) return;
    try {
      await deleteHomeBlock(id);
      setSections((ss) => ss.filter((s) => s.key !== blockKey(id)));
      if (editing === id) setEditing(null);
      toast.success("Abschnitt gelöscht");
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Fehler");
    }
  }
  const all = releases.flatMap((r) => r.tracks.map((t) => ({ ...t, release: r })));
  const ready = all.filter((t) => t.audioStatus === "READY" && t.release.isPublished);
  const [hero, setHero] = useState<string[]>(
    all.filter((t) => t.inHero).sort((a, b) => a.heroOrder - b.heroOrder).map((t) => t.id),
  );
  const [saving, setSaving] = useState(false);
  const byId = new Map(all.map((t) => [t.id, t]));

  async function save() {
    setSaving(true);
    try {
      await saveHome({ sections, hero, about, aboutEn });
      toast.success("Startseite gespeichert");
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Fehler");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <section className="space-y-3">
        <div>
          <h3 className="font-medium">MP3-Player im Hero</h3>
          <p className="text-xs text-muted-foreground">
            Diese Titel spielt der Player oben auf der Startseite, in dieser Reihenfolge. Ist die Liste leer, läuft das neueste Release.
            Nur Titel mit dem Status „Streambar“ (Audio hochgeladen und verarbeitet) aus veröffentlichten Releases können gewählt werden.
          </p>
        </div>
        <ol className="space-y-1.5">
          {hero.map((id, i) => {
            const t = byId.get(id);
            if (!t) return null;
            return (
              <li key={id} className="flex items-center gap-2 rounded-md border p-2">
                <span className="w-5 text-center font-mono text-xs text-muted-foreground">{i + 1}</span>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {t.release.coverUrl ? <img src={t.release.coverUrl} alt="" className="size-8 rounded object-cover" /> : <Disc3 className="size-8 text-muted-foreground" />}
                <span className="min-w-0 flex-1 truncate text-sm">
                  {t.title}{sameAsRelease(t) ? null : <span className="text-muted-foreground"> · {t.release.title}</span>}
                  {!t.release.isPublished && <span className="ml-1 text-xs text-amber-400">(Release nicht veröffentlicht)</span>}
                </span>
                <Button variant="ghost" size="icon" aria-label="Nach oben" onClick={() => setHero((h) => move(h, i, -1))}><ChevronUp className="size-4" /></Button>
                <Button variant="ghost" size="icon" aria-label="Nach unten" onClick={() => setHero((h) => move(h, i, 1))}><ChevronDown className="size-4" /></Button>
                <Button variant="ghost" size="icon" aria-label="Entfernen" onClick={() => setHero((h) => h.filter((x) => x !== id))}><X className="size-4" /></Button>
              </li>
            );
          })}
        </ol>
        {ready.filter((t) => !hero.includes(t.id)).length > 0 ? (
          <div className="rounded-md border border-dashed p-2">
            <p className="mb-1.5 px-1 text-xs text-muted-foreground">Hinzufügen:</p>
            <ul className="max-h-64 space-y-0.5 overflow-auto">
              {ready.filter((t) => !hero.includes(t.id)).map((t) => (
                <li key={t.id}>
                  <button type="button" className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-muted" onClick={() => setHero((h) => [...h, t.id])}>
                    <Plus className="size-3.5" /> {t.title}{sameAsRelease(t) ? null : <span className="text-muted-foreground"> · {t.release.title}</span>}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          hero.length === 0 && <p className="text-sm text-muted-foreground">Noch keine streambaren Titel. Lade unter „Releases“ Audio hoch.</p>
        )}
      </section>

      <section className="space-y-3">
        <div>
          <h3 className="font-medium">Abschnitte unter dem Hero</h3>
          <p className="text-xs text-muted-foreground">Reihenfolge und Sichtbarkeit. Leere Abschnitte (z. B. ohne Videos) werden automatisch ausgeblendet.</p>
        </div>
        <ul className="space-y-1.5">
          {sections.map((s, i) => {
            const id = blockIdOf(s.key);
            const block = id ? blockById.get(id) : undefined;
            if (id && !block) return null;
            return (
              <li key={s.key} className="rounded-md border">
                <div className="flex items-center gap-3 p-2.5">
                  <Switch checked={s.enabled} onCheckedChange={(v) => setSections((ss) => ss.map((x) => (x.key === s.key ? { ...x, enabled: v } : x)))} aria-label={`${labelOf(s.key)} anzeigen`} />
                  <span className={`min-w-0 flex-1 truncate text-sm ${s.enabled ? "" : "text-muted-foreground line-through"}`}>
                    {labelOf(s.key)}
                    {block && <span className="ml-2 rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-semibold text-primary">EIGEN</span>}
                  </span>
                  {block && (
                    <Button variant="ghost" size="icon" aria-label="Bearbeiten" aria-expanded={editing === block.id} onClick={() => setEditing((e) => (e === block.id ? null : block.id))}><Pencil className="size-4" /></Button>
                  )}
                  <Button variant="ghost" size="icon" aria-label="Nach oben" onClick={() => setSections((ss) => move(ss, i, -1))}><ChevronUp className="size-4" /></Button>
                  <Button variant="ghost" size="icon" aria-label="Nach unten" onClick={() => setSections((ss) => move(ss, i, 1))}><ChevronDown className="size-4" /></Button>
                </div>
                {block && editing === block.id && (
                  <BlockEditor key={block.updatedAt.toString()} block={block} onDelete={() => removeBlock(block.id)} onSaved={() => router.refresh()} />
                )}
                {s.key === "about" && (
                  <div className="space-y-2 border-t p-3">
                    <BiField label="Text für „Über mich“ (nur Startseite, Markdown)" multiline rows={5} de={about} en={aboutEn} onDe={setAbout} onEn={setAboutEn}
                      hint="Unabhängig von der Bio der Link-in-Bio-Seite. Leer = Abschnitt wird nicht angezeigt." />
                    <TranslateButton pairs={[{ de: about, en: aboutEn, setEn: setAboutEn }]} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        <Button type="button" variant="outline" onClick={addBlock}><Plus className="size-4" /> Eigener Abschnitt</Button>
        <p className="text-xs text-muted-foreground">Reihenfolge, Sichtbarkeit und „Über mich“ werden mit „Startseite speichern“ übernommen, eigene Abschnitte mit ihrem eigenen Speichern-Button.</p>
      </section>

      <div className="flex justify-end lg:col-span-2">
        <Button onClick={save} disabled={saving}>{saving ? "Speichere…" : "Startseite speichern"}</Button>
      </div>
    </div>
  );
}

/** Editor for one custom homepage section (saved on its own). */
function BlockEditor({ block, onDelete, onSaved }: { block: HomeBlock; onDelete: () => void; onSaved: () => void }) {
  const [title, setTitle] = useState(block.title);
  const [titleEn, setTitleEn] = useState(enOf(block.en, "title"));
  const [body, setBody] = useState(block.body);
  const [bodyEn, setBodyEn] = useState(enOf(block.en, "body"));
  const [imageUrl, setImageUrl] = useState<string | null>(block.imageUrl);
  const [buttonLabel, setButtonLabel] = useState(block.buttonLabel);
  const [buttonLabelEn, setButtonLabelEn] = useState(enOf(block.en, "buttonLabel"));
  const [buttonUrl, setButtonUrl] = useState(block.buttonUrl ?? "");
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    try {
      await saveHomeBlock(block.id, {
        title, body, imageUrl, buttonLabel, buttonUrl: buttonUrl.trim() || null,
        en: { title: titleEn, body: bodyEn, buttonLabel: buttonLabelEn },
      });
      toast.success("Abschnitt gespeichert");
      onSaved();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Fehler");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4 border-t p-3">
      <BiField label="Überschrift" de={title} en={titleEn} onDe={setTitle} onEn={setTitleEn} />
      <BiField label="Text (Markdown: **fett**, [Link](https://…), Listen)" multiline rows={6} de={body} en={bodyEn} onDe={setBody} onEn={setBodyEn} />
      <UploadField label="Bild (optional)" value={imageUrl} onChange={setImageUrl} accept="image/*" />
      <BiField label="Button-Text (optional)" de={buttonLabel} en={buttonLabelEn} onDe={setButtonLabel} onEn={setButtonLabelEn} />
      <div className="space-y-1.5">
        <Label htmlFor={`btn-url-${block.id}`}>Button-Link</Label>
        <Input id={`btn-url-${block.id}`} value={buttonUrl} onChange={(e) => setButtonUrl(e.target.value)} placeholder="https://… oder /music" />
        <p className="text-xs text-muted-foreground">Der Button erscheint nur, wenn Text und Link gesetzt sind.</p>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <TranslateButton pairs={[
          { de: title, en: titleEn, setEn: setTitleEn },
          { de: body, en: bodyEn, setEn: setBodyEn },
          { de: buttonLabel, en: buttonLabelEn, setEn: setButtonLabelEn },
        ]} />
        <div className="flex gap-2">
          <Button type="button" variant="ghost" onClick={onDelete}><Trash2 className="size-4" /> Löschen</Button>
          <Button type="button" onClick={save} disabled={saving}>{saving ? "Speichere…" : "Abschnitt speichern"}</Button>
        </div>
      </div>
    </div>
  );
}
