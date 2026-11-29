"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { LabItem } from "@prisma/client";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { deleteLabItem, moveLabItems, saveLabItem } from "@/lib/actions/music";
import { UploadField } from "./UploadField";
import { BiField, TranslateButton, enOf } from "./i18n-fields";

type TrackOpt = { id: string; label: string };

const KINDS = [{ v: "NOTE", l: "Notiz" }, { v: "IMAGE", l: "Bild / Skizze" }, { v: "SNIPPET", l: "Demo-Schnipsel (Audio)" }] as const;
const COLORS = [{ v: "pink", c: "#C21A83" }, { v: "violet", c: "#7C33E0" }, { v: "edge", c: "#40308F" }, { v: "paper", c: "#efe7d6" }, { v: "ink", c: "#111" }] as const;

/** A random free-ish spot and slight tilt for a new card. */
function randomSpot() {
  return { x: 30 + Math.random() * 30, y: 20 + Math.random() * 40, rotation: Math.round((Math.random() * 10 - 5) * 10) / 10 };
}

export function LabPanel({ items, tracks }: { items: LabItem[]; tracks: TrackOpt[] }) {
  const router = useRouter();
  const board = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState(() => Object.fromEntries(items.map((i) => [i.id, { x: i.x, y: i.y }])));
  const [dirty, setDirty] = useState(false);
  const [selected, setSelected] = useState<string | null>(items[0]?.id ?? null);
  const drag = useRef<{ id: string; dx: number; dy: number } | null>(null);
  const sel = items.find((i) => i.id === selected) ?? null;

  function onDown(e: React.PointerEvent, id: string) {
    const b = board.current!.getBoundingClientRect();
    const p = pos[id] ?? { x: 10, y: 10 };
    drag.current = { id, dx: e.clientX - (b.left + (p.x / 100) * b.width), dy: e.clientY - (b.top + (p.y / 100) * b.height) };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    setSelected(id);
  }
  function onMove(e: React.PointerEvent) {
    const d = drag.current;
    if (!d) return;
    const b = board.current!.getBoundingClientRect();
    const x = Math.max(0, Math.min(88, ((e.clientX - d.dx - b.left) / b.width) * 100));
    const y = Math.max(0, Math.min(88, ((e.clientY - d.dy - b.top) / b.height) * 100));
    setPos((ps) => ({ ...ps, [d.id]: { x, y } }));
    setDirty(true);
  }

  async function savePositions() {
    await moveLabItems(Object.entries(pos).map(([id, p]) => ({ id, x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 })));
    setDirty(false);
    toast.success("Positionen gespeichert");
    router.refresh();
  }

  async function add(kind: "NOTE" | "IMAGE" | "SNIPPET") {
    await saveLabItem(null, { kind, title: kind === "NOTE" ? "Neue Notiz" : "", text: "", mediaUrl: null, trackId: null, ...randomSpot(), color: "pink", isActive: true });
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Dein experimentelles Skizzenbuch: Notizen, Bilder und Demo-Schnipsel, die Besucher herumziehen können. Zieh die Karten hier an ihre Startposition.
      </p>
      <div className="flex flex-wrap gap-2">
        {KINDS.map((k) => <Button key={k.v} variant="outline" size="sm" onClick={() => add(k.v)}><Plus className="size-4" /> {k.l}</Button>)}
        {dirty && <Button size="sm" className="ml-auto" onClick={savePositions}>Positionen speichern</Button>}
      </div>
      <div
        ref={board}
        onPointerMove={onMove}
        onPointerUp={() => (drag.current = null)}
        className="relative aspect-[16/9] w-full touch-none overflow-hidden rounded-lg border bg-[radial-gradient(circle,rgba(255,255,255,.08)_1px,transparent_1px)] [background-size:18px_18px]"
      >
        {items.map((it) => {
          const p = pos[it.id] ?? { x: it.x, y: it.y };
          const color = COLORS.find((c) => c.v === it.color)?.c ?? "#C21A83";
          return (
            <button
              key={it.id}
              type="button"
              onPointerDown={(e) => onDown(e, it.id)}
              className={`absolute w-[18%] cursor-grab rounded-md border p-2 text-left text-xs shadow-lg active:cursor-grabbing ${selected === it.id ? "ring-2 ring-primary" : ""} ${it.isActive ? "" : "opacity-40"}`}
              style={{ left: `${p.x}%`, top: `${p.y}%`, transform: `rotate(${it.rotation}deg)`, background: it.color === "paper" ? color : "#1b1522", borderColor: color, color: it.color === "paper" ? "#111" : "#fff" }}
            >
              <span className="block truncate font-medium">{it.title || KINDS.find((k) => k.v === it.kind)?.l}</span>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {it.kind === "IMAGE" && it.mediaUrl && <img src={it.mediaUrl} alt="" className="mt-1 aspect-square w-full rounded object-cover" draggable={false} />}
              {it.kind === "SNIPPET" && <span className="mt-1 block opacity-70">▶ {tracks.find((t) => t.id === it.trackId)?.label ?? "kein Titel gewählt"}</span>}
            </button>
          );
        })}
      </div>
      {sel && <LabEditor key={sel.id} item={sel} tracks={tracks} />}
    </div>
  );
}

function LabEditor({ item, tracks }: { item: LabItem; tracks: TrackOpt[] }) {
  const router = useRouter();
  const [title, setTitle] = useState(item.title);
  const [titleEn, setTitleEn] = useState(enOf(item.en, "title"));
  const [text, setText] = useState(item.text ?? "");
  const [textEn, setTextEn] = useState(enOf(item.en, "text"));
  const [mediaUrl, setMediaUrl] = useState<string | null>(item.mediaUrl);
  const [trackId, setTrackId] = useState(item.trackId ?? "none");
  const [rotation, setRotation] = useState(item.rotation);
  const [color, setColor] = useState(item.color);
  const [isActive, setIsActive] = useState(item.isActive);

  async function save() {
    await saveLabItem(item.id, {
      kind: item.kind, title, text, mediaUrl, trackId: trackId === "none" ? null : trackId,
      x: item.x, y: item.y, rotation, color, isActive, en: { title: titleEn, text: textEn },
    });
    toast.success("Gespeichert");
    router.refresh();
  }

  return (
    <div className="space-y-4 rounded-lg border p-4">
      <div className="flex items-center justify-between">
        <h3 className="font-medium">{KINDS.find((k) => k.v === item.kind)?.l} bearbeiten</h3>
        <label className="flex items-center gap-2 text-sm"><Switch checked={isActive} onCheckedChange={setIsActive} /> Sichtbar</label>
      </div>
      <BiField label="Überschrift" de={title} en={titleEn} onDe={setTitle} onEn={setTitleEn} />
      <BiField label="Text" multiline rows={3} de={text} en={textEn} onDe={setText} onEn={setTextEn} />
      {item.kind === "IMAGE" && <UploadField label="Bild" value={mediaUrl} onChange={setMediaUrl} />}
      {item.kind === "SNIPPET" && (
        <div className="space-y-1.5">
          <Label>Titel zum Abspielen (läuft über den geschützten Stream)</Label>
          <Select value={trackId} onValueChange={(v) => v && setTrackId(v)}>
            <SelectTrigger className="w-full sm:w-80"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="none">— keiner —</SelectItem>
              {tracks.map((t) => <SelectItem key={t.id} value={t.id}>{t.label}</SelectItem>)}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">Tipp: Lege für Demos ein unveröffentlichtes Release „Demos“ an. Dessen Titel sind dann nur hier im Lab hörbar, nicht in der Diskografie.</p>
        </div>
      )}
      <div className="flex flex-wrap items-end gap-6">
        <div className="space-y-1.5">
          <Label>Farbe</Label>
          <div className="flex gap-1.5">
            {COLORS.map((c) => (
              <button key={c.v} type="button" aria-label={c.v} onClick={() => setColor(c.v)} className={`size-7 rounded-full border ${color === c.v ? "ring-2 ring-primary ring-offset-2 ring-offset-background" : ""}`} style={{ background: c.c }} />
            ))}
          </div>
        </div>
        <div className="space-y-1.5">
          <Label>Drehung: {rotation}°</Label>
          <input type="range" min={-15} max={15} step={0.5} value={rotation} onChange={(e) => setRotation(Number(e.target.value))} className="w-44" />
        </div>
        <div className="ml-auto flex gap-2">
          <Button variant="ghost" size="icon" aria-label="Löschen" onClick={async () => { if (confirm("Karte löschen?")) { await deleteLabItem(item.id); router.refresh(); } }}><Trash2 className="size-4" /></Button>
          <TranslateButton pairs={[{ de: title, en: titleEn, setEn: setTitleEn }, { de: text, en: textEn, setEn: setTextEn }]} />
          <Button onClick={save}>Speichern</Button>
        </div>
      </div>
    </div>
  );
}
