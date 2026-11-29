import { readFile } from "node:fs/promises";
import path from "node:path";
import { hlsDir, isTrackId } from "@/lib/audio/storage";
import { verifyStreamToken } from "@/lib/audio/token";

export const runtime = "nodejs";

/** One encrypted segment (useless without the key). */
export async function GET(req: Request, ctx: RouteContext<"/api/stream/[trackId]/seg/[n]">) {
  const { trackId, n } = await ctx.params;
  const t = new URL(req.url).searchParams.get("t");
  if (!isTrackId(trackId) || !/^\d{1,5}$/.test(n) || !verifyStreamToken(trackId, t)) {
    return new Response("Forbidden", { status: 403 });
  }
  const file = path.join(hlsDir(trackId), `seg${n.padStart(4, "0")}.ts`);
  const data = await readFile(file).catch(() => null);
  if (!data) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(data), {
    headers: { "Content-Type": "video/mp2t", "Cache-Control": "private, max-age=600", "X-Robots-Tag": "noindex" },
  });
}
