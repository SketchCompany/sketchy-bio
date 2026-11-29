"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Release, Video } from "@prisma/client";
import { ChevronDown, ChevronUp, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { youtubeId } from "@/lib/embeds";
import { deleteVideo, reorder, saveVideo } from "@/lib/actions/music";
import { BiField, TranslateButton, enOf } from "./i18n-fields";

export function VideosPanel({ videos, releases }: { videos: Video[]; releases: Pick<Release, "id" | "title">[] }) {
  const router = useRouter();
  const [url, setUrl] = useState("");

  async function add() {
    if (!youtubeId(url)) return toast.error("Das ist kein gültiger YouTube-Link");
    await saveVideo(null, { youtubeUrl: url, title: "", releaseId: null, isActive: true });
    setUrl("");
    router.refresh();
  }

  async function shift(i: number, d: -1 | 1) {
    const ids = videos.map((v) => v.id);
    const j = i + d;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    await reorder("video", ids);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        YouTube-Videos für den Videos-Abschnitt und die Release-Seiten. Sie laden erst, wenn jemand auf Play drückt, das ist schneller und datenschutzfreundlicher.
      </p>
      <div className="flex gap-2">
        <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://www.youtube.com/watch?v=…" onKeyDown={(e) => e.key === "Enter" && add()} />
        <Button onClick={add}><Plus className="size-4" /> Video</Button>
      </div>
      <ul className="space-y-3">
        {videos.map((v, i) => (
          <VideoRow key={v.id} v={v} releases={releases} onUp={() => shift(i, -1)} onDown={() => shift(i, 1)} />
        ))}
      </ul>
    </div>
  );
}

function VideoRow({ v, releases, onUp, onDown }: { v: Video; releases: Pick<Release, "id" | "title">[]; onUp: () => void; onDown: () => void }) {
  const router = useRouter();
  const [title, setTitle] = useState(v.title);
  const [titleEn, setTitleEn] = useState(enOf(v.en, "title"));
  const [releaseId, setReleaseId] = useState(v.releaseId ?? "none");
  const [isActive, setIsActive] = useState(v.isActive);
  const id = youtubeId(v.youtubeUrl);

  async function save() {
    await saveVideo(v.id, { youtubeUrl: v.youtubeUrl, title, releaseId: releaseId === "none" ? null : releaseId, isActive, en: { title: titleEn } });
    toast.success("Video gespeichert");
    router.refresh();
  }

  return (
    <li className="grid gap-3 rounded-lg border p-3 sm:grid-cols-[180px_1fr]">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {id && <img src={`https://i.ytimg.com/vi/${id}/mqdefault.jpg`} alt="" className="aspect-video w-full rounded object-cover" />}
      <div className="space-y-3">
        <BiField label="Titel" de={title} en={titleEn} onDe={setTitle} onEn={setTitleEn} />
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1.5">
            <Label>Gehört zu Release</Label>
            <Select value={releaseId} onValueChange={(x) => x && setReleaseId(x)}>
              <SelectTrigger className="w-56"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">— keinem —</SelectItem>
                {releases.map((r) => <SelectItem key={r.id} value={r.id}>{r.title}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <label className="flex items-center gap-2 pb-2 text-sm"><Switch checked={isActive} onCheckedChange={setIsActive} /> Sichtbar</label>
          <div className="ml-auto flex gap-1">
            <Button variant="ghost" size="icon" onClick={onUp} aria-label="Nach oben"><ChevronUp className="size-4" /></Button>
            <Button variant="ghost" size="icon" onClick={onDown} aria-label="Nach unten"><ChevronDown className="size-4" /></Button>
            <Button variant="ghost" size="icon" aria-label="Löschen" onClick={async () => { if (confirm("Video entfernen?")) { await deleteVideo(v.id); router.refresh(); } }}><Trash2 className="size-4" /></Button>
            <TranslateButton pairs={[{ de: title, en: titleEn, setEn: setTitleEn }]} />
            <Button size="sm" onClick={save}>Speichern</Button>
          </div>
        </div>
      </div>
    </li>
  );
}
