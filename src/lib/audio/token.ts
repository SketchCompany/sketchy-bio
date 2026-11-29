import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

// Short-lived, track-bound stream tokens: "<expiry>.<hmac>".
const TTL_SEC = 15 * 60;

function secret(): string {
  const s = process.env.AUTH_SECRET;
  if (!s) throw new Error("AUTH_SECRET is not set");
  return s;
}

function sign(trackId: string, exp: number): string {
  return createHmac("sha256", secret()).update(`stream:${trackId}:${exp}`).digest("base64url").slice(0, 32);
}

export function issueStreamToken(trackId: string): { token: string; expiresAt: number } {
  const exp = Math.floor(Date.now() / 1000) + TTL_SEC;
  return { token: `${exp}.${sign(trackId, exp)}`, expiresAt: exp * 1000 };
}

export function verifyStreamToken(trackId: string, token: string | null): boolean {
  if (!token) return false;
  const [expStr, sig] = token.split(".");
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || !sig || exp < Date.now() / 1000) return false;
  const want = Buffer.from(sign(trackId, exp));
  const got = Buffer.from(sig);
  return want.length === got.length && timingSafeEqual(want, got);
}

// Tiny per-IP limiter for token issuing (single PM2 process, so in-memory is enough).
const hits = new Map<string, { n: number; reset: number }>();
export function rateLimit(key: string, max = 40, windowMs = 60_000): boolean {
  const now = Date.now();
  const h = hits.get(key);
  if (!h || h.reset < now) {
    hits.set(key, { n: 1, reset: now + windowMs });
    if (hits.size > 5000) for (const [k, v] of hits) if (v.reset < now) hits.delete(k);
    return true;
  }
  h.n++;
  return h.n <= max;
}

export function clientIp(req: Request): string {
  return (
    req.headers.get("cf-connecting-ip") ||
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "local"
  );
}
