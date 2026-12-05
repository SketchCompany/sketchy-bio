"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Profile } from "@prisma/client";
import { Plus, Trash2, ChevronUp, ChevronDown } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { UploadField } from "./UploadField";
import { BiField, TranslateButton, enOf } from "./i18n-fields";
import { updateProfile } from "@/lib/actions";
import { resolveTicker } from "@/lib/homepage";

type Social = { label: string; url: string; icon?: string };

const ICONS = ["link", "instagram", "tiktok", "youtube", "spotify", "apple", "soundcloud", "bandcamp", "discord", "mail", "calendar", "bag", "music"];

export function ProfileForm({ profile }: { profile: Profile | null }) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [artistName, setArtistName] = useState(profile?.artistName ?? "Sketchy");
  const [heroKicker, setHeroKicker] = useState(profile?.heroKicker ?? "Producer · Artist");
  const [tagline, setTagline] = useState(profile?.tagline ?? "");
  const [bio, setBio] = useState(profile?.bio ?? "");
  const [logoUrl, setLogoUrl] = useState<string | null>(profile?.logoUrl ?? null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(profile?.avatarUrl ?? null);
  const [ogImageUrl, setOgImageUrl] = useState<string | null>(profile?.ogImageUrl ?? null);
  const [social, setSocial] = useState<Social[]>(
    (profile?.socialLinks as Social[] | null) ?? [],
  );
  const [topLeft, setTopLeft] = useState(profile?.topLeft ?? "Self-hosted");
  const [topRight, setTopRight] = useState(profile?.topRight ?? "Transmission 001");
  const initialTicker = resolveTicker(profile?.ticker);
  const [tickerEnabled, setTickerEnabled] = useState(initialTicker.enabled);
  const [tickerSpeed, setTickerSpeed] = useState(initialTicker.speedSec);
  const [tickerItems, setTickerItems] = useState<string[]>(initialTicker.items);
  const en = profile?.en;
  const [heroKickerEn, setHeroKickerEn] = useState(enOf(en, "heroKicker"));
  const [taglineEn, setTaglineEn] = useState(enOf(en, "tagline"));
  const [bioEn, setBioEn] = useState(enOf(en, "bio"));
  const [topLeftEn, setTopLeftEn] = useState(enOf(en, "topLeft"));
  const [topRightEn, setTopRightEn] = useState(enOf(en, "topRight"));
  const [tickerEn, setTickerEn] = useState(
    Array.isArray((en as { tickerItems?: string[] } | null)?.tickerItems) ? (en as { tickerItems: string[] }).tickerItems.join("\n") : "",
  );
  const [verification, setVerification] = useState(profile?.googleSiteVerification ?? "");
  const [genres, setGenres] = useState(profile?.genres ?? "");
  const [location, setLocation] = useState(profile?.location ?? "");
  const [alternateNames, setAlternateNames] = useState(profile?.alternateNames ?? "");

  const setTicker = (i: number, value: string) =>
    setTickerItems((items) => items.map((it, idx) => (idx === i ? value : it)));
  const moveTicker = (i: number, dir: -1 | 1) =>
    setTickerItems((items) => {
      const j = i + dir;
      if (j < 0 || j >= items.length) return items;
      const copy = [...items];
      [copy[i], copy[j]] = [copy[j], copy[i]];
      return copy;
    });

  const setLink = (i: number, patch: Partial<Social>) =>
    setSocial((s) => s.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));

  const move = (i: number, dir: -1 | 1) =>
    setSocial((s) => {
      const j = i + dir;
      if (j < 0 || j >= s.length) return s;
      const copy = [...s];
      [copy[i], copy[j]] = [copy[j], copy[i]];
      return copy;
    });

  async function save() {
    setSaving(true);
    try {
      await updateProfile({
        artistName, heroKicker, tagline, bio, logoUrl, avatarUrl, ogImageUrl,
        topLeft, topRight,
        ticker: {
          enabled: tickerEnabled,
          speedSec: tickerSpeed,
          items: tickerItems.map((s) => s.trim()).filter(Boolean),
        },
        socialLinks: social.filter((s) => s.label && s.url),
        googleSiteVerification: verification.trim() || null,
        genres, location, alternateNames,
        en: {
          heroKicker: heroKickerEn, tagline: taglineEn, bio: bioEn, topLeft: topLeftEn, topRight: topRightEn,
          tickerItems: tickerEn.split("\n").map((x) => x.trim()).filter(Boolean),
        },
      });
      toast.success("Profil gespeichert");
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-2xl space-y-5">
      <div className="flex justify-end gap-2">
        <TranslateButton pairs={[
          { de: heroKicker, en: heroKickerEn, setEn: setHeroKickerEn },
          { de: tagline, en: taglineEn, setEn: setTaglineEn },
          { de: bio, en: bioEn, setEn: setBioEn },
          { de: topLeft, en: topLeftEn, setEn: setTopLeftEn },
          { de: topRight, en: topRightEn, setEn: setTopRightEn },
          { de: tickerItems.join("\n"), en: tickerEn, setEn: setTickerEn },
        ]} />
        <Button onClick={save} disabled={saving}>{saving ? "Speichere…" : "Profil speichern"}</Button>
      </div>
      <div className="space-y-2">
        <Label htmlFor="p-name">Künstlername</Label>
        <Input id="p-name" value={artistName} onChange={(e) => setArtistName(e.target.value)} />
        <p className="text-xs text-muted-foreground">Erscheint als Hauptüberschrift (H1) und in jedem Seitentitel bei Google.</p>
      </div>
      <BiField label="Kicker (kleine Zeile über dem Namen)" de={heroKicker} en={heroKickerEn} onDe={setHeroKicker} onEn={setHeroKickerEn} placeholder="Producer · Artist" />
      <BiField label="Tagline" de={tagline} en={taglineEn} onDe={setTagline} onEn={setTaglineEn}
        hint="Wird auch als Beschreibung bei Google genutzt. Am besten 1 Satz mit Genre und Stadt, z. B. „Lo-Fi-Producer aus Leipzig“." />
      <BiField label="Bio" multiline rows={4} de={bio} en={bioEn} onDe={setBio} onEn={setBioEn} hint="Erscheint im Abschnitt „Über“ und auf der Bio-Seite." />

      <UploadField label="Logo (oben auf der Bio-Seite und in der Navigation)" value={logoUrl} onChange={setLogoUrl} />
      <UploadField label="Avatar (optional)" value={avatarUrl} onChange={setAvatarUrl} />
      <UploadField label="Vorschaubild beim Teilen (OG-Bild, 1200×630)" value={ogImageUrl} onChange={setOgImageUrl} />

      <div className="space-y-3 rounded-md border border-border p-4">
        <Label>SEO / Google</Label>
        <div className="space-y-2">
          <Label htmlFor="p-gsv" className="text-xs text-muted-foreground">Google Search Console – Bestätigungscode (nur der content-Wert des Meta-Tags)</Label>
          <Input id="p-gsv" value={verification} onChange={(e) => setVerification(e.target.value)} placeholder="z. B. AbC123…" className="font-mono" />
          <p className="text-xs text-muted-foreground">
            In der Search Console „URL-Präfix“ → „HTML-Tag“ wählen, den Code hier eintragen, speichern, dann dort „Bestätigen“ klicken und <code>/sitemap.xml</code> einreichen.
          </p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="p-genres" className="text-xs text-muted-foreground">Genres (kommagetrennt, die ersten zwei landen im Seitentitel)</Label>
          <Input id="p-genres" value={genres} onChange={(e) => setGenres(e.target.value)} placeholder="Indie, Electronic, Neo-Psychedelic, Synth-Pop" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="p-loc" className="text-xs text-muted-foreground">Herkunft (Stadt, Land)</Label>
          <Input id="p-loc" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Lübeck, Germany" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="p-alt" className="text-xs text-muted-foreground">Auch bekannt als (kommagetrennt, z. B. Handles)</Label>
          <Input id="p-alt" value={alternateNames} onChange={(e) => setAlternateNames(e.target.value)} placeholder="sketjy" />
          <p className="text-xs text-muted-foreground">
            Hilft Google, „Sketchy“ als Künstler vom englischen Wort zu unterscheiden (strukturierte Daten).
          </p>
        </div>
      </div>

      <div className="space-y-3 rounded-md border border-border p-4">
        <Label>Obere Leiste (Bio-Seite)</Label>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <BiField label="Links" de={topLeft} en={topLeftEn} onDe={setTopLeft} onEn={setTopLeftEn} />
          <BiField label="Rechts" de={topRight} en={topRightEn} onDe={setTopRight} onEn={setTopRightEn} />
        </div>
      </div>

      <div className="space-y-3 rounded-md border border-border p-4">
        <div className="flex items-center justify-between">
          <Label>Laufband (Bio-Seite)</Label>
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">Show</span>
            <Switch checked={tickerEnabled} onCheckedChange={setTickerEnabled} />
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Label htmlFor="p-speed" className="text-xs text-muted-foreground">Scroll seconds</Label>
          <Input
            id="p-speed"
            type="number"
            min={5}
            max={180}
            className="w-24"
            value={tickerSpeed}
            onChange={(e) => setTickerSpeed(Number(e.target.value) || 26)}
          />
          <span className="text-xs text-muted-foreground">lower = faster</span>
        </div>
        {tickerItems.map((item, i) => (
          <div key={i} className="flex items-center gap-2">
            <div className="flex flex-col">
              <Button type="button" variant="ghost" size="icon" className="size-5" disabled={i === 0} onClick={() => moveTicker(i, -1)} aria-label="Move up">
                <ChevronUp className="size-4" />
              </Button>
              <Button type="button" variant="ghost" size="icon" className="size-5" disabled={i === tickerItems.length - 1} onClick={() => moveTicker(i, 1)} aria-label="Move down">
                <ChevronDown className="size-4" />
              </Button>
            </div>
            <Input className="flex-1" placeholder="Phrase" value={item} onChange={(e) => setTicker(i, e.target.value)} />
            <Button type="button" variant="ghost" size="icon" className="text-destructive" onClick={() => setTickerItems((items) => items.filter((_, idx) => idx !== i))}>
              <Trash2 className="size-4" />
            </Button>
          </div>
        ))}
        <Button type="button" variant="secondary" size="sm" onClick={() => setTickerItems((items) => [...items, ""])}>
          <Plus className="mr-1 size-4" /> Phrase hinzufügen
        </Button>
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Englische Phrasen (eine pro Zeile, leer = deutsche)</Label>
          <Textarea rows={3} value={tickerEn} onChange={(e) => setTickerEn(e.target.value)} className="border-dashed" />
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <Label>Social Links</Label>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setSocial((s) => [...s, { label: "", url: "", icon: "link" }])}
          >
            <Plus className="mr-1 size-4" /> Add
          </Button>
        </div>
        {social.map((link, i) => (
          <div key={i} className="flex flex-wrap items-center gap-2">
            <div className="flex flex-col">
              <Button type="button" variant="ghost" size="icon" className="size-5" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up">
                <ChevronUp className="size-4" />
              </Button>
              <Button type="button" variant="ghost" size="icon" className="size-5" disabled={i === social.length - 1} onClick={() => move(i, 1)} aria-label="Move down">
                <ChevronDown className="size-4" />
              </Button>
            </div>
            <Input className="w-32" placeholder="Label" value={link.label} onChange={(e) => setLink(i, { label: e.target.value })} />
            <Input className="min-w-[180px] flex-1" placeholder="https://…" value={link.url} onChange={(e) => setLink(i, { url: e.target.value })} />
            <Select value={link.icon ?? "link"} onValueChange={(v) => setLink(i, { icon: v ?? "link" })}>
              <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
              <SelectContent>
                {ICONS.map((ic) => <SelectItem key={ic} value={ic}>{ic}</SelectItem>)}
              </SelectContent>
            </Select>
            <Button type="button" variant="ghost" size="icon" className="text-destructive" onClick={() => setSocial((s) => s.filter((_, idx) => idx !== i))}>
              <Trash2 className="size-4" />
            </Button>
          </div>
        ))}
      </div>

      <Button onClick={save} disabled={saving}>{saving ? "Speichere…" : "Profil speichern"}</Button>
    </div>
  );
}
