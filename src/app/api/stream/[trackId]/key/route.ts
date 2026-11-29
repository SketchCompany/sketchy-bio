import { readFile } from "node:fs/promises";
import path from "node:path";
import { hlsDir, isTrackId } from "@/lib/audio/storage";
import { verifyStreamToken } from "@/lib/audio/token";

export const runtime = "nodejs";

/** AES-128 key for the segments. Only with a valid token, never cached, never navigated to. */
export async function GET(req: Request, ctx: RouteContext<"/api/stream/[trackId]/key">) {
  const { trackId } = await ctx.params;
  const t = new URL(req.url).searchParams.get("t");
  if (!isTrackId(trackId) || !verifyStreamToken(trackId, t)) return new Response("Forbidden", { status: 403 });
  // "none" = typed into the address bar, cross-site = another page. Old browsers send nothing.
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return new Response("Forbidden", { status: 403 });
  if (req.headers.get("sec-fetch-dest") === "document") return new Response("Forbidden", { status: 403 });

  const key = await readFile(path.join(hlsDir(trackId), "key.bin")).catch(() => null);
  if (!key) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(key), {
    headers: { "Content-Type": "application/octet-stream", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
  });
}
