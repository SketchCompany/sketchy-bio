// One-off: turn the black-background logo into a transparent PNG.
// Alpha follows brightness (max channel), colours are un-premultiplied so the
// neon keeps its saturation, then empty edges are trimmed.
// Usage: node scripts/logo-alpha.mjs <in.png> <out.png>
import sharp from "sharp";

const [input, output] = process.argv.slice(2);
if (!input || !output) throw new Error("usage: node scripts/logo-alpha.mjs <in.png> <out.png>");

const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const LOW = 18, HIGH = 120; // below LOW → fully transparent, above HIGH → fully opaque
for (let i = 0; i < data.length; i += 4) {
  const r = data[i], g = data[i + 1], b = data[i + 2];
  const m = Math.max(r, g, b);
  const a = Math.min(1, Math.max(0, (m - LOW) / (HIGH - LOW)));
  if (a === 0) { data[i] = data[i + 1] = data[i + 2] = data[i + 3] = 0; continue; }
  // Scale colour up so that, composited on black, it looks like the original.
  const k = Math.min(255 / m, 1 / a);
  data[i] = Math.round(r * k);
  data[i + 1] = Math.round(g * k);
  data[i + 2] = Math.round(b * k);
  data[i + 3] = Math.round(a * 255);
}
// Crop to where the logo really is (ignore stray grain pixels), plus a little air.
const W = info.width, H = info.height, rowHits = new Array(H).fill(0), colHits = new Array(W).fill(0);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (data[(y * W + x) * 4 + 3] > 96) { rowHits[y]++; colHits[x]++; }
const first = (arr) => arr.findIndex((n) => n > 2), last = (arr) => arr.length - 1 - [...arr].reverse().findIndex((n) => n > 2);
const pad = 16;
const left = Math.max(0, first(colHits) - pad), right = Math.min(W - 1, last(colHits) + pad);
const top = Math.max(0, first(rowHits) - pad), bottom = Math.min(H - 1, last(rowHits) + pad);
await sharp(data, { raw: info })
  .extract({ left, top, width: right - left + 1, height: bottom - top + 1 })
  .png({ compressionLevel: 9 })
  .toFile(output);
const meta = await sharp(output).metadata();
console.log(`${output}: ${meta.width}x${meta.height}`);
