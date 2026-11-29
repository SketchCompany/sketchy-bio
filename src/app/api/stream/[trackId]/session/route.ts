import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isTrackId } from "@/lib/audio/storage";
import { clientIp, issueStreamToken, rateLimit } from "@/lib/audio/token";

export const runtime = "nodejs";

/** Issue a short-lived token for one track. The player calls this before loading. */
export async function POST(req: Request, ctx: RouteContext<"/api/stream/[trackId]/session">) {
  const { trackId } = await ctx.params;
  if (!isTrackId(trackId)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  // Only our own pages may ask for tokens.
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (!rateLimit(`s:${clientIp(req)}`)) return NextResponse.json({ error: "Too many requests" }, { status: 429 });

  const track = await prisma.track.findFirst({
    // Published releases, plus demo snippets pinned to the Lab (their release may stay hidden).
    where: { id: trackId, audioStatus: "READY", OR: [{ release: { isPublished: true } }, { labItems: { some: { isActive: true } } }] },
    select: { id: true },
  });
  if (!track) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const { token, expiresAt } = issueStreamToken(trackId);
  return NextResponse.json(
    { src: `/api/stream/${trackId}/index.m3u8?t=${encodeURIComponent(token)}`, expiresAt },
    { headers: { "Cache-Control": "no-store" } },
  );
}
