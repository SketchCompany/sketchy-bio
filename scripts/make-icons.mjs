// Square favicons from the transparent logo mark: Google needs a square icon
// (multiple of 48 px); the source logo is 1440×861. Run: node scripts/make-icons.mjs
import sharp from "sharp";

const SRC = "public/sketchy-logo-mark.png";
const out = [
  ["public/icon-512.png", 512, 24],
  ["public/icon-192.png", 192, 8],
  ["public/apple-icon.png", 180, 14],
  ["public/icon-48.png", 48, 0],
];
for (const [file, size, pad] of out) {
  const inner = size - pad * 2;
  const logo = await sharp(SRC).trim().resize(inner, inner, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).toBuffer();
  await sharp({ create: { width: size, height: size, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 1 } } })
    .composite([{ input: logo, gravity: "center" }])
    .png({ compressionLevel: 9, palette: true })
    .toFile(file);
  console.log(file);
}
