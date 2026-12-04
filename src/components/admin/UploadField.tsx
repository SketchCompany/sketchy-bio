"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function UploadField({
  label,
  value,
  onChange,
  accept = "image/*",
}: {
  label: string;
  value: string | null | undefined;
  onChange: (url: string | null) => void;
  accept?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  // null = idle, 0–99 = sending, 100 = server is processing (sharp re-encode).
  const [progress, setProgress] = useState<number | null>(null);
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  const busy = progress !== null;

  useEffect(() => () => { if (localPreview) URL.revokeObjectURL(localPreview); }, [localPreview]);

  function upload(file: File) {
    if (file.type.startsWith("image/")) setLocalPreview(URL.createObjectURL(file));
    setProgress(0);
    const done = () => { setProgress(null); setLocalPreview(null); };
    // XHR rather than fetch: only XHR reports upload progress.
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/upload");
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) setProgress(Math.min(99, Math.round((e.loaded / e.total) * 100)));
    };
    xhr.upload.onload = () => setProgress(100);
    xhr.onload = () => {
      let json: { url?: string; error?: string } = {};
      try { json = JSON.parse(xhr.responseText || "{}"); } catch {}
      if (xhr.status >= 200 && xhr.status < 300 && json.url) {
        onChange(json.url);
        toast.success("Hochgeladen");
      } else {
        toast.error(json.error || `Upload fehlgeschlagen (${xhr.status})`);
      }
      done();
    };
    xhr.onerror = () => { toast.error("Upload fehlgeschlagen"); done(); };
    const body = new FormData();
    body.append("file", file);
    xhr.send(body);
  }

  const preview = localPreview ?? (value && /\.(png|jpe?g|webp|avif|gif)$/i.test(value) ? value : null);

  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <div className="flex items-center gap-2">
        <Input
          value={value ?? ""}
          placeholder="https://…  or upload a file"
          onChange={(e) => onChange(e.target.value || null)}
        />
        <Button
          type="button"
          variant="secondary"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
        >
          {busy ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
          {busy ? "Lädt…" : "Upload"}
        </Button>
        {value && !busy && (
          <Button type="button" variant="ghost" size="icon" onClick={() => onChange(null)}>
            <X className="size-4" />
          </Button>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) upload(f);
          e.target.value = "";
        }}
      />
      {busy && (
        <div className="space-y-1" role="status" aria-live="polite">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className={`h-full rounded-full bg-primary transition-[width] duration-200 ${progress === 100 ? "animate-pulse" : ""}`}
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            {progress === 100 ? (
              <><Loader2 className="size-3 animate-spin" /> Wird verarbeitet…</>
            ) : (
              <>Hochladen… {progress} %</>
            )}
          </p>
        </div>
      )}
      {preview && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={preview}
          alt="Vorschau"
          className={`mt-1 h-20 w-auto rounded-md border border-border object-contain ${busy ? "opacity-60" : ""}`}
        />
      )}
    </div>
  );
}
