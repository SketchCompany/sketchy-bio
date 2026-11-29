"use client";

import { createContext, useContext, useState } from "react";
import { Languages } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { translateTexts } from "@/lib/actions/music";

/** Whether a DeepL key is configured (set once by the dashboard). */
export const TranslateContext = createContext(false);

/** A German field with its English counterpart directly underneath. */
export function BiField({
  label, de, en, onDe, onEn, multiline = false, rows = 3, placeholder, hint,
}: {
  label: string; de: string; en: string; onDe: (v: string) => void; onEn: (v: string) => void;
  multiline?: boolean; rows?: number; placeholder?: string; hint?: string;
}) {
  const F = multiline ? Textarea : Input;
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <div className="relative">
        <span className="pointer-events-none absolute top-2 right-2 z-10 rounded bg-muted px-1.5 text-[10px] font-semibold text-muted-foreground">DE</span>
        <F value={de} onChange={(e) => onDe(e.target.value)} placeholder={placeholder} {...(multiline ? { rows } : {})} />
      </div>
      <div className="relative">
        <span className="pointer-events-none absolute top-2 right-2 z-10 rounded bg-primary/15 px-1.5 text-[10px] font-semibold text-primary">EN</span>
        <F
          value={en}
          onChange={(e) => onEn(e.target.value)}
          placeholder={de ? "Englisch (leer = deutscher Text)" : "Englisch"}
          className="border-dashed"
          {...(multiline ? { rows: Math.max(2, rows - 1) } : {})}
        />
      </div>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

type Pair = { de: string; en: string; setEn: (v: string) => void };

/** Fills the English fields from the German ones via DeepL (empty ones only, unless `overwrite`). */
export function TranslateButton({ pairs, size = "sm" }: { pairs: Pair[]; size?: "sm" | "default" }) {
  const enabled = useContext(TranslateContext);
  const [busy, setBusy] = useState(false);
  if (!enabled) return null;

  async function run(overwrite: boolean) {
    const todo = pairs.filter((p) => p.de.trim() && (overwrite || !p.en.trim()));
    if (todo.length === 0) {
      toast.info("Alles schon übersetzt. Mit Shift-Klick wird neu übersetzt.");
      return;
    }
    setBusy(true);
    try {
      const out = await translateTexts(todo.map((p) => p.de));
      todo.forEach((p, i) => p.setEn(out[i]));
      toast.success(`${todo.length} Feld${todo.length > 1 ? "er" : ""} übersetzt. Bitte kurz prüfen und speichern.`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Übersetzung fehlgeschlagen");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button type="button" variant="outline" size={size} disabled={busy} onClick={(e) => run(e.shiftKey)} title="Leere englische Felder übersetzen (Shift-Klick: alle neu)">
      <Languages className="size-4" /> {busy ? "Übersetze…" : "Ins Englische übersetzen"}
    </Button>
  );
}

/** Read a string from an `en` JSON blob. */
export function enOf(en: unknown, key: string): string {
  return en && typeof en === "object" && typeof (en as Record<string, unknown>)[key] === "string" ? ((en as Record<string, string>)[key]) : "";
}
