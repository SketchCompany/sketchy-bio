import "server-only";
import path from "node:path";

// Audio masters and their encrypted HLS renditions live OUTSIDE public/, so
// nothing here is reachable except through the token-checked stream routes.
export function audioRoot(): string {
  const dir = process.env.AUDIO_DIR || "storage/audio";
  return path.isAbsolute(dir) ? dir : path.join(process.cwd(), dir);
}

const ID = /^[a-z0-9]{8,40}$/i;

export function isTrackId(id: string): boolean {
  return ID.test(id);
}

export function trackDir(id: string): string {
  if (!isTrackId(id)) throw new Error("Invalid track id");
  return path.join(audioRoot(), id);
}

export const hlsDir = (id: string) => path.join(trackDir(id), "hls");
