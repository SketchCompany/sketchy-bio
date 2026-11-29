import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { prisma } from "@/lib/prisma";
import { resolveTheme } from "@/lib/theme";

export const runtime = "nodejs";
export const alt = "Release cover";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Uploaded covers are webp, which the OG renderer can't read: hand it a PNG data URL. */
async function coverDataUrl(url: string | null): Promise<string | null> {
  if (!url) return null;
  try {
    let buf: Buffer;
    if (url.startsWith("/uploads/")) {
      const dir = process.env.UPLOAD_DIR || "public/uploads";
      const abs = path.isAbsolute(dir) ? dir : path.join(process.cwd(), dir);
      buf = await readFile(path.join(abs, path.basename(url)));
    } else if (/^https:\/\//.test(url)) {
      buf = Buffer.from(await (await fetch(url)).arrayBuffer());
    } else return null;
    const png = await sharp(buf).resize(560, 560, { fit: "cover" }).png().toBuffer();
    return `data:image/png;base64,${png.toString("base64")}`;
  } catch {
    return null;
  }
}

export default async function Image({ params }: { params: Promise<{ lang: string; slug: string }> }) {
  const { slug } = await params;
  const [r, profile] = await Promise.all([
    prisma.release.findUnique({ where: { slug }, include: { _count: { select: { tracks: true } } } }),
    prisma.profile.findFirst({ select: { artistName: true, theme: true } }),
  ]);
  const theme = resolveTheme(profile?.theme);
  const cover = await coverDataUrl(r?.coverUrl ?? null);
  const accent = r?.accent || theme.pink;

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", gap: 56, padding: 70, background: `linear-gradient(135deg, ${accent} 0%, #0b0711 55%, #000 100%)`, color: theme.text }}>
        {cover ? (
          <img src={cover} width={490} height={490} alt="" style={{ borderRadius: 14, boxShadow: "0 30px 80px rgba(0,0,0,.6)" }} />
        ) : (
          <div style={{ width: 490, height: 490, borderRadius: 14, background: accent, display: "flex" }} />
        )}
        <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
          <div style={{ display: "flex", fontSize: 26, letterSpacing: 6, textTransform: "uppercase", color: "rgba(255,255,255,.7)" }}>
            {`${r?.type ?? ""} · ${profile?.artistName ?? "Sketchy"}`}
          </div>
          <div style={{ display: "flex", fontSize: 84, lineHeight: 1.02, marginTop: 18, fontWeight: 700 }}>{r?.title ?? "Release"}</div>
          {r && (
            <div style={{ display: "flex", fontSize: 28, marginTop: 26, color: "rgba(255,255,255,.75)" }}>
              {`${r.releaseDate.getFullYear()}${r._count.tracks ? ` · ${r._count.tracks} Tracks` : ""}`}
            </div>
          )}
        </div>
      </div>
    ),
    size,
  );
}
