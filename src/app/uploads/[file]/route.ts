import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { uploadDir } from "@/lib/paths";

export const runtime = "nodejs";

const TYPES: Record<string, string> = {
  webp: "image/webp", gif: "image/gif", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg",
  avif: "image/avif", mp4: "video/mp4", webm: "video/webm", mov: "video/quicktime",
};
const NAME = /^[\w-]+\.(webp|gif|png|jpe?g|avif|mp4|webm|mov)$/i;

/**
 * Serves uploaded media from UPLOAD_DIR. Next only serves public/ files that
 * existed at startup, so runtime uploads need this route. Names are random
 * UUIDs that never change, hence the immutable cache.
 */
export async function GET(req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  if (!NAME.test(file)) return new Response("Not found", { status: 404 });
  const abs = path.join(uploadDir(), file);
  const info = await stat(abs).catch(() => null);
  if (!info?.isFile()) return new Response("Not found", { status: 404 });

  const headers: Record<string, string> = {
    "Content-Type": TYPES[file.split(".").pop()!.toLowerCase()],
    "Cache-Control": "public, max-age=31536000, immutable",
    "Accept-Ranges": "bytes",
  };
  const body = (start: number, end: number) =>
    Readable.toWeb(createReadStream(abs, { start, end })) as ReadableStream;

  // Range requests, so videos can seek.
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") ?? "");
  if (m && (m[1] || m[2])) {
    const size = info.size;
    let start = m[1] ? Number(m[1]) : size - Number(m[2]);
    let end = m[1] && m[2] ? Number(m[2]) : size - 1;
    start = Math.max(0, start);
    end = Math.min(end, size - 1);
    if (start > end) {
      return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
    }
    return new Response(body(start, end), {
      status: 206,
      headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": String(end - start + 1) },
    });
  }
  return new Response(body(0, Math.max(0, info.size - 1)), {
    headers: { ...headers, "Content-Length": String(info.size) },
  });
}
