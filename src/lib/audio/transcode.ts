import "server-only";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdir, readdir, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/prisma";
import { hlsDir, trackDir } from "./storage";

/** Locate the uploaded master ("source.<ext>") of a track. */
export async function findSource(id: string): Promise<string | null> {
  const files = await readdir(trackDir(id)).catch(() => [] as string[]);
  const f = files.find((n) => n.startsWith("source."));
  return f ? path.join(trackDir(id), f) : null;
}

function run(cmd: string, args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ["ignore", "pipe", "pipe"] });
    let out = "";
    let err = "";
    p.stdout.on("data", (d) => (out += d));
    p.stderr.on("data", (d) => (err = (err + d).slice(-4000)));
    p.on("error", reject);
    p.on("close", (code) => (code === 0 ? resolve(out) : reject(new Error(err.trim().split("\n").slice(-3).join(" ") || `${cmd} exited ${code}`))));
  });
}

async function probeDuration(file: string): Promise<number | null> {
  const out = await run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", file]).catch(() => "");
  const n = Number(out.trim());
  return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
}

/**
 * Encode the master to AES-128 encrypted HLS (AAC 192k, 6 s segments) with a
 * fresh random key. Built in a temp dir and swapped in, so a re-upload never
 * leaves a half-written rendition behind.
 */
async function transcode(id: string): Promise<void> {
  const src = await findSource(id);
  if (!src) throw new Error("No uploaded audio file");
  const dir = trackDir(id);
  const tmp = path.join(dir, `hls-${Date.now()}`);
  await mkdir(tmp, { recursive: true });
  const keyFile = path.join(tmp, "key.bin");
  await writeFile(keyFile, randomBytes(16));
  // key info: URI written into the playlist, then the key path. IV = segment number.
  const keyInfo = path.join(tmp, "key.info");
  await writeFile(keyInfo, `key\n${keyFile}\n`);
  try {
    await run("ffmpeg", [
      "-hide_banner", "-loglevel", "error", "-y",
      "-i", src,
      "-vn", "-map", "0:a:0",
      "-c:a", "aac", "-b:a", "192k", "-ar", "44100", "-ac", "2",
      "-f", "hls", "-hls_time", "6", "-hls_playlist_type", "vod",
      "-hls_key_info_file", keyInfo,
      "-hls_segment_filename", path.join(tmp, "seg%04d.ts"),
      path.join(tmp, "index.m3u8"),
    ]);
    await rm(keyInfo, { force: true });
    const durationSec = await probeDuration(src);
    await rm(hlsDir(id), { recursive: true, force: true });
    await rename(tmp, hlsDir(id));
    await prisma.track.update({ where: { id }, data: { audioStatus: "READY", audioError: null, ...(durationSec ? { durationSec } : {}) } });
  } catch (e) {
    await rm(tmp, { recursive: true, force: true });
    throw e;
  }
}

// One encode at a time: the Pi has 4 cores and also serves the site.
let chain: Promise<void> = Promise.resolve();

export function enqueueTranscode(id: string): Promise<void> {
  const job = chain.then(async () => {
    try {
      await transcode(id);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      await prisma.track.update({ where: { id }, data: { audioStatus: "FAILED", audioError: msg.slice(0, 500) } }).catch(() => {});
    }
  });
  chain = job;
  return job;
}
