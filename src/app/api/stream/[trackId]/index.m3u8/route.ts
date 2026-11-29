import { readFile } from "node:fs/promises";
import path from "node:path";
import { hlsDir, isTrackId } from "@/lib/audio/storage";
import { verifyStreamToken } from "@/lib/audio/token";

export const runtime = "nodejs";

/** The track's playlist, rewritten so the key and every segment carry the token. */
export async function GET(req: Request, ctx: RouteContext<"/api/stream/[trackId]/index.m3u8">) {
  const { trackId } = await ctx.params;
  const t = new URL(req.url).searchParams.get("t");
  if (!isTrackId(trackId) || !verifyStreamToken(trackId, t)) return new Response("Forbidden", { status: 403 });

  const raw = await readFile(path.join(hlsDir(trackId), "index.m3u8"), "utf8").catch(() => null);
  if (!raw) return new Response("Not found", { status: 404 });
  const q = `t=${encodeURIComponent(t!)}`;
  const body = raw
    .split("\n")
    .map((line) => {
      if (line.startsWith("#EXT-X-KEY")) return line.replace(/URI="[^"]*"/, `URI="key?${q}"`);
      const m = line.match(/^seg(\d+)\.ts$/);
      return m ? `seg/${Number(m[1])}?${q}` : line;
    })
    .join("\n");
  return new Response(body, {
    headers: { "Content-Type": "application/vnd.apple.mpegurl", "Cache-Control": "private, no-store" },
  });
}
