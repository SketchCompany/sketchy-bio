// Draws the MP3 player's colour display onto a 2D canvas. Shared by the 3D
// model (as a CanvasTexture) and the flat fallback player (a plain <canvas>).

import { releaseSuffix, type PlayerTrack } from "@/components/player/types";
import type { RepeatMode } from "@/components/player/PlayerProvider";

export type DisplayView = "now" | "menu";

export type DisplayState = {
  track: PlayerTrack | null;
  queue: PlayerTrack[];
  index: number;
  playing: boolean;
  loading: boolean;
  error: string | null;
  time: number;
  duration: number;
  volume: number;
  repeat: RepeatMode;
  shuffle: boolean;
  view: DisplayView;
  cursor: number;
  locked: boolean;
  /** Transient overlay (volume, mode, lock) shown until `until` (ms timestamp). */
  toast: { kind: "volume" | "mode" | "lock" | "text"; text?: string; until: number } | null;
  artist: string;
  labels: { tracks: string; noMusic: string; locked: string; tapToPlay: string };
  fonts: { mono: string; display: string; displayStyle?: string; body?: string };
  levels: Float32Array;
  hasLevels: boolean;
};

export const DISPLAY_W = 512;
export const DISPLAY_H = 392;

const covers = new Map<string, HTMLImageElement>();
function cover(url: string | null | undefined): HTMLImageElement | null {
  if (!url) return null;
  let img = covers.get(url);
  if (!img) {
    img = new Image();
    img.decoding = "async";
    img.src = url;
    covers.set(url, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

function mmss(s: number) {
  if (!Number.isFinite(s) || s < 0) s = 0;
  return `${Math.floor(s / 60)}:${Math.floor(s % 60).toString().padStart(2, "0")}`;
}

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  const f = h.length === 3 ? h.split("").map((c) => c + c).join("") : h.padEnd(6, "0");
  const n = parseInt(f.slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const rgba = (hex: string, a: number) => { const [r, g, b] = hexToRgb(hex); return `rgba(${r},${g},${b},${a})`; };

function ellipsize(ctx: CanvasRenderingContext2D, text: string, max: number) {
  if (ctx.measureText(text).width <= max) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > max) t = t.slice(0, -1);
  return `${t}…`;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

const ICON_PATHS = {
  play: ("M7 4.5v15l12.5-7.5z"),
  pause: ("M6.5 4.5h4v15h-4zM13.5 4.5h4v15h-4z"),
  lock: ("M7 10V8a5 5 0 0 1 10 0v2h1v10H6V10zm2 0h6V8a3 3 0 0 0-6 0z"),
  repeat: ("M7 7h10v3l4-4-4-4v3H5v6h2zM17 17H7v-3l-4 4 4 4v-3h12v-6h-2z"),
  shuffle: ("M14.8 4H20v5.2l-1.9-1.9-3.2 3.2-1.4-1.4 3.2-3.2zM4 5.4 5.4 4 20 18.6 18.6 20zM20 14.8V20h-5.2l1.9-1.9-3.2-3.2 1.4-1.4 3.2 3.2z"),
  note: ("M9 18.5a2.5 2.5 0 1 1-2-2.45V5l11-2v11.5a2.5 2.5 0 1 1-2-2.45V6.4l-7 1.27z"),
};

// Path2D only exists in the browser, so build the icons lazily.
type IconName = keyof typeof ICON_PATHS;
let icons: Record<IconName, Path2D> | null = null;

function icon(ctx: CanvasRenderingContext2D, name: IconName, x: number, y: number, size: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 24, size / 24);
  ctx.fillStyle = color;
  icons ??= Object.fromEntries(Object.entries(ICON_PATHS).map(([k, d]) => [k, new Path2D(d)])) as Record<IconName, Path2D>;
  ctx.fill(icons[name]);
  ctx.restore();
}

export function drawDisplay(ctx: CanvasRenderingContext2D, s: DisplayState, now: number) {
  const W = DISPLAY_W;
  const H = DISPLAY_H;
  const accent = s.track?.release.accent || "#C21A83";
  // Before the first play the element has no duration yet: use the stored one.
  if (!(s.duration > 0) && s.track?.durationSec) s = { ...s, duration: s.track.durationSec };
  const mono = s.fonts.mono || "ui-monospace, monospace"; // numbers only
  const body = s.fonts.body || "system-ui, sans-serif";
  const disp = s.fonts.display || "sans-serif";

  // Backlit LCD: accent-tinted gradient.
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, rgba(accent, 0.55));
  bg.addColorStop(0.55, "#120a1c");
  bg.addColorStop(1, "#05030a");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Status bar.
  ctx.fillStyle = "rgba(0,0,0,.35)";
  ctx.fillRect(0, 0, W, 34);
  ctx.font = `600 17px ${mono}`;
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#fff";
  const d = new Date(now);
  ctx.fillText(`${d.getHours().toString().padStart(2, "0")}:${d.getMinutes().toString().padStart(2, "0")}`, 14, 18);
  if (s.playing) icon(ctx, "play", 86, 7, 20, "#fff");
  else if (s.track) icon(ctx, "pause", 86, 7, 20, "rgba(255,255,255,.7)");
  if (s.shuffle) icon(ctx, "shuffle", 112, 7, 20, "#fff");
  else if (s.repeat !== "off") {
    icon(ctx, "repeat", 112, 7, 20, "#fff");
    if (s.repeat === "one") { ctx.font = `700 11px ${mono}`; ctx.fillText("1", 134, 22); }
  }
  if (s.locked) icon(ctx, "lock", 150, 7, 20, "#fff");
  // Battery.
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 2;
  roundRect(ctx, W - 58, 10, 40, 17, 3);
  ctx.stroke();
  ctx.fillStyle = "#fff";
  ctx.fillRect(W - 17, 15, 4, 7);
  ctx.fillStyle = "#7CFFB2";
  ctx.fillRect(W - 55, 13, 28, 11);

  if (!s.track) {
    ctx.textAlign = "center";
    ctx.fillStyle = "#fff";
    ctx.font = `${s.fonts.displayStyle || "normal"} 30px ${disp}`;
    ctx.fillText(s.artist, W / 2, H / 2 - 20);
    ctx.font = `500 16px ${body}`;
    ctx.fillStyle = "rgba(255,255,255,.7)";
    ctx.fillText(s.labels.noMusic.toUpperCase(), W / 2, H / 2 + 30);
    ctx.textAlign = "left";
    drawOverlay(ctx, s, now, accent, mono, body);
    return;
  }

  if (s.view === "menu") drawMenu(ctx, s, accent, mono, body);
  else drawNow(ctx, s, now, accent, mono, disp, body);
  drawOverlay(ctx, s, now, accent, mono, body);
}

function drawNow(ctx: CanvasRenderingContext2D, s: DisplayState, now: number, accent: string, mono: string, disp: string, body: string) {
  const W = DISPLAY_W;
  const t = s.track!;
  // Cover.
  const cx = 18, cy = 50, cs = 150;
  ctx.save();
  roundRect(ctx, cx, cy, cs, cs, 8);
  ctx.clip();
  const img = cover(t.release.coverUrl);
  if (img) ctx.drawImage(img, cx, cy, cs, cs);
  else {
    const g = ctx.createLinearGradient(cx, cy, cx + cs, cy + cs);
    g.addColorStop(0, accent);
    g.addColorStop(1, "#1a0f29");
    ctx.fillStyle = g;
    ctx.fillRect(cx, cy, cs, cs);
    icon(ctx, "note", cx + cs / 2 - 30, cy + cs / 2 - 30, 60, "rgba(255,255,255,.85)");
  }
  ctx.restore();
  ctx.strokeStyle = "rgba(255,255,255,.25)";
  ctx.lineWidth = 1.5;
  roundRect(ctx, cx, cy, cs, cs, 8);
  ctx.stroke();

  // Text block.
  const tx = cx + cs + 18;
  const tw = W - tx - 16;
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "rgba(255,255,255,.6)";
  ctx.font = `600 13px ${mono}`;
  ctx.fillText(`${s.index + 1} / ${s.queue.length}`, tx, 70);
  ctx.fillStyle = "#fff";
  // Shrink-to-fit (22px down to 18px) before falling back to the marquee:
  // the display face is wide, and most titles fit at a slightly smaller size.
  const title = t.title;
  let size = 22;
  ctx.font = `400 ${size}px ${disp}`;
  while (size > 18 && ctx.measureText(title).width > tw) {
    size -= 1;
    ctx.font = `400 ${size}px ${disp}`;
  }
  const tWidth = ctx.measureText(title).width;
  ctx.save();
  ctx.beginPath();
  ctx.rect(tx, 84, tw, 40);
  ctx.clip();
  if (tWidth > tw) {
    const span = tWidth + 50;
    const HOLD = 1200, SPEED = 40; // ms pause at the start, ms per pixel
    const cycle = HOLD + span * SPEED;
    const tc = now % cycle;
    const off = tc < HOLD ? 0 : (tc - HOLD) / SPEED;
    ctx.fillText(title, tx - off, 112);
    ctx.fillText(title, tx - off + span, 112);
  } else ctx.fillText(title, tx, 112);
  ctx.restore();
  ctx.font = `500 17px ${body}`;
  ctx.fillStyle = "rgba(255,255,255,.85)";
  ctx.fillText(ellipsize(ctx, s.artist, tw), tx, 148);
  const rel = releaseSuffix(t);
  if (rel) {
    ctx.fillStyle = "rgba(255,255,255,.55)";
    ctx.fillText(ellipsize(ctx, rel, tw), tx, 172);
  }
  if (s.loading || s.error) {
    ctx.fillStyle = s.error ? "#FF9DB5" : "rgba(255,255,255,.7)";
    ctx.font = `600 13px ${body}`;
    ctx.fillText(s.error ? "STREAM ERROR" : "BUFFERING" + ".".repeat(Math.floor(now / 300) % 4), tx, 196);
  }

  // Visualizer.
  const n = s.levels.length;
  const vx = 18, vy = 226, vw = W - 36, vh = 82;
  const bw = vw / n;
  for (let i = 0; i < n; i++) {
    let v = s.levels[i];
    if (!s.hasLevels) {
      // Synthetic bars when no analyser is available (or paused: a calm idle line).
      const k = s.playing ? 1 : 0.08;
      v = k * (0.25 + 0.55 * Math.abs(Math.sin(now / 260 + i * 0.7) * Math.cos(now / 410 + i * 0.33)));
    }
    const h = Math.max(3, v * vh);
    const g = ctx.createLinearGradient(0, vy + vh - h, 0, vy + vh);
    g.addColorStop(0, "#fff");
    g.addColorStop(0.35, accent);
    g.addColorStop(1, rgba(accent, 0.35));
    ctx.fillStyle = g;
    roundRect(ctx, vx + i * bw + 1.5, vy + vh - h, bw - 3, h, 2);
    ctx.fill();
  }

  // Progress.
  const py = 336;
  const pct = s.duration > 0 ? Math.min(1, s.time / s.duration) : 0;
  ctx.fillStyle = "rgba(255,255,255,.18)";
  roundRect(ctx, 18, py, W - 36, 9, 4.5);
  ctx.fill();
  ctx.fillStyle = "#fff";
  roundRect(ctx, 18, py, Math.max(9, (W - 36) * pct), 9, 4.5);
  ctx.fill();
  ctx.font = `600 15px ${mono}`;
  ctx.fillStyle = "rgba(255,255,255,.8)";
  ctx.fillText(mmss(s.time), 18, py + 36);
  ctx.textAlign = "right";
  ctx.fillText(`-${mmss(Math.max(0, s.duration - s.time))}`, W - 18, py + 36);
  ctx.textAlign = "left";
}

function drawMenu(ctx: CanvasRenderingContext2D, s: DisplayState, accent: string, mono: string, body: string) {
  const W = DISPLAY_W;
  ctx.fillStyle = "rgba(255,255,255,.95)";
  ctx.font = `700 15px ${body}`;
  ctx.textBaseline = "middle";
  ctx.fillText(s.labels.tracks.toUpperCase(), 18, 56);
  const rowH = 44;
  const top = 76;
  const visible = 7;
  const start = Math.max(0, Math.min(s.cursor - 3, s.queue.length - visible));
  for (let r = 0; r < visible; r++) {
    const i = start + r;
    const t = s.queue[i];
    if (!t) break;
    const y = top + r * rowH;
    const sel = i === s.cursor;
    if (sel) {
      ctx.fillStyle = accent;
      roundRect(ctx, 10, y, W - 20, rowH - 4, 6);
      ctx.fill();
    }
    ctx.fillStyle = sel ? "#fff" : "rgba(255,255,255,.82)";
    ctx.font = `600 14px ${mono}`;
    ctx.fillText((i + 1).toString().padStart(2, "0"), 22, y + rowH / 2 - 2);
    ctx.font = `500 19px ${body}`;
    ctx.fillText(ellipsize(ctx, t.title, W - 150), 60, y + rowH / 2 - 2);
    if (i === s.index && s.playing) icon(ctx, "play", W - 44, y + 9, 22, "#fff");
    else if (t.durationSec) {
      ctx.textAlign = "right";
      ctx.font = `500 14px ${mono}`;
      ctx.fillStyle = sel ? "#fff" : "rgba(255,255,255,.55)";
      ctx.fillText(mmss(t.durationSec), W - 22, y + rowH / 2 - 2);
      ctx.textAlign = "left";
    }
  }
  // Scrollbar.
  if (s.queue.length > visible) {
    const trackH = visible * rowH;
    const h = (visible / s.queue.length) * trackH;
    const y = top + (start / s.queue.length) * trackH;
    ctx.fillStyle = "rgba(255,255,255,.15)";
    ctx.fillRect(W - 6, top, 3, trackH);
    ctx.fillStyle = "#fff";
    ctx.fillRect(W - 6, y, 3, h);
  }
}

function drawOverlay(ctx: CanvasRenderingContext2D, s: DisplayState, now: number, accent: string, mono: string, body: string) {
  const toast = s.toast;
  if (!toast || toast.until < now) return;
  const W = DISPLAY_W;
  const H = DISPLAY_H;
  const a = Math.min(1, (toast.until - now) / 200);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = "rgba(5,3,10,.82)";
  roundRect(ctx, 56, H / 2 - 62, W - 112, 124, 14);
  ctx.fill();
  ctx.strokeStyle = rgba(accent, 0.9);
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "#fff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  if (toast.kind === "volume") {
    ctx.font = `700 15px ${body}`;
    ctx.fillText(`VOL ${Math.round(s.volume * 100)}`, W / 2, H / 2 - 26);
    const bars = 20;
    const bw = (W - 180) / bars;
    for (let i = 0; i < bars; i++) {
      ctx.fillStyle = i < Math.round(s.volume * bars) ? accent : "rgba(255,255,255,.18)";
      ctx.fillRect(90 + i * bw, H / 2 + 2, bw - 3, 22);
    }
  } else if (toast.kind === "lock") {
    icon(ctx, "lock", W / 2 - 22, H / 2 - 44, 44, "#fff");
    ctx.font = `700 16px ${body}`;
    ctx.fillText((toast.text || s.labels.locked).toUpperCase(), W / 2, H / 2 + 26);
  } else {
    ctx.font = `700 18px ${body}`;
    ctx.fillText((toast.text || "").toUpperCase(), W / 2, H / 2);
  }
  ctx.restore();
}
