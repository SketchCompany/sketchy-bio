import { NextResponse } from "next/server";
import { createWriteStream } from "node:fs";
import { mkdir, readdir, rm } from "node:fs/promises";
import path from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isTrackId, trackDir } from "@/lib/audio/storage";
import { enqueueTranscode } from "@/lib/audio/transcode";

export const runtime = "nodejs";

// Cloudflare's free plan rejects request bodies over 100 MB.
const MAX_BYTES = 95 * 1024 * 1024;
const EXT: Record<string, string> = {
  "audio/mpeg": "mp3", "audio/mp3": "mp3",
  "audio/wav": "wav", "audio/x-wav": "wav", "audio/wave": "wav", "audio/vnd.wave": "wav",
  "audio/flac": "flac", "audio/x-flac": "flac",
  "audio/aiff": "aiff", "audio/x-aiff": "aiff",
  "audio/mp4": "m4a", "audio/x-m4a": "m4a", "audio/m4a": "m4a", "audio/aac": "aac",
};

/**
 * Raw-body upload of a track master: PUT /api/upload/audio?trackId=…
 * with Content-Type set to the file's MIME type. Streams straight to disk,
 * then queues the encrypted HLS encode.
 */
export async function PUT(req: Request) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const trackId = new URL(req.url).searchParams.get("trackId") ?? "";
  if (!isTrackId(trackId)) return NextResponse.json({ error: "Bad track id" }, { status: 400 });
  const track = await prisma.track.findUnique({ where: { id: trackId }, select: { id: true } });
  if (!track) return NextResponse.json({ error: "Track not found" }, { status: 404 });

  const type = (req.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  const ext = EXT[type];
  if (!ext) return NextResponse.json({ error: `Unsupported type: ${type || "unknown"}` }, { status: 415 });
  const declared = Number(req.headers.get("content-length") || 0);
  if (declared > MAX_BYTES) return NextResponse.json({ error: "File exceeds 95 MB" }, { status: 413 });
  if (!req.body) return NextResponse.json({ error: "Empty body" }, { status: 400 });

  const dir = trackDir(trackId);
  await mkdir(dir, { recursive: true });
  for (const f of await readdir(dir)) if (f.startsWith("source.") || f.startsWith("upload.")) await rm(path.join(dir, f), { force: true });
  const dest = path.join(dir, `source.${ext}`);

  let size = 0;
  const limiter = new Transform({
    transform(chunk, _enc, cb) {
      size += chunk.length;
      if (size > MAX_BYTES) cb(new Error("too large"));
      else cb(null, chunk);
    },
  });
  try {
    await pipeline(Readable.fromWeb(req.body as import("node:stream/web").ReadableStream), limiter, createWriteStream(dest));
  } catch {
    await rm(dest, { force: true });
    return NextResponse.json({ error: size > MAX_BYTES ? "File exceeds 95 MB" : "Upload failed" }, { status: size > MAX_BYTES ? 413 : 500 });
  }

  await prisma.track.update({ where: { id: trackId }, data: { audioStatus: "PROCESSING", audioError: null } });
  void enqueueTranscode(trackId).then(() => revalidatePath("/", "layout"));
  return NextResponse.json({ ok: true, status: "PROCESSING" });
}
