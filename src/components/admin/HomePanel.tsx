"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronUp, Disc3, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { HOME_SECTION_LABELS, type HomeSections } from "@/lib/home-sections";
import { saveHome } from "@/lib/actions/music";
import type { ReleaseRow } from "./ReleasesPanel";

function move<T>(list: T[], i: number, d: -1 | 1): T[] {
  const j = i + d;
  if (j < 0 || j >= list.length) return list;
  const c = [...list];
  [c[i], c[j]] = [c[j], c[i]];
  return c;
}

export function HomePanel({ sections: initial, releases }: { sections: HomeSections; releases: ReleaseRow[] }) {
  const router = useRouter();
  const [sections, setSections] = useState(initial);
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
      await saveHome({ sections, hero });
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
                  {t.title} <span className="text-muted-foreground">· {t.release.title}</span>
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
                    <Plus className="size-3.5" /> {t.title} <span className="text-muted-foreground">· {t.release.title}</span>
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
          {sections.map((s, i) => (
            <li key={s.key} className="flex items-center gap-3 rounded-md border p-2.5">
              <Switch checked={s.enabled} onCheckedChange={(v) => setSections((ss) => ss.map((x) => (x.key === s.key ? { ...x, enabled: v } : x)))} aria-label={`${HOME_SECTION_LABELS[s.key]} anzeigen`} />
              <span className={`flex-1 text-sm ${s.enabled ? "" : "text-muted-foreground line-through"}`}>{HOME_SECTION_LABELS[s.key]}</span>
              <Button variant="ghost" size="icon" aria-label="Nach oben" onClick={() => setSections((ss) => move(ss, i, -1))}><ChevronUp className="size-4" /></Button>
              <Button variant="ghost" size="icon" aria-label="Nach unten" onClick={() => setSections((ss) => move(ss, i, 1))}><ChevronDown className="size-4" /></Button>
            </li>
          ))}
        </ul>
      </section>

      <div className="flex justify-end lg:col-span-2">
        <Button onClick={save} disabled={saving}>{saving ? "Speichere…" : "Startseite speichern"}</Button>
      </div>
    </div>
  );
}
