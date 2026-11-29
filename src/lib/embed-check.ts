export type FrameStatus = "ok" | "blocked" | "unknown";

/** True if a CSP `frame-ancestors` directive forbids being framed by other origins. */
function cspBlocks(csp: string | null): boolean {
  if (!csp) return false;
  const m = csp.match(/frame-ancestors\s+([^;]+)/i);
  if (!m) return false;
  const sources = m[1].trim().split(/\s+/);
  // Wildcard (or a bare scheme) lets anyone frame it; 'none'/'self'/specific hosts don't.
  return !sources.some((s) => s === "*" || /^https?:$/i.test(s));
}

/**
 * Ask the remote server whether its page may be shown in an iframe on our site.
 * Bot challenges (Cloudflare) and network errors yield "unknown" so a working
 * embed is never hidden just because the Pi couldn't see the real response.
 */
export async function checkFrameable(src: string): Promise<FrameStatus> {
  let url: URL;
  try {
    url = new URL(src);
  } catch {
    return "unknown";
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return "unknown";

  try {
    const res = await fetch(url, {
      method: "GET",
      redirect: "follow",
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
      headers: { "user-agent": "Mozilla/5.0 (compatible; embed-check)", accept: "text/html" },
    });
    // We only need the headers.
    res.body?.cancel().catch(() => {});
    if (res.headers.get("cf-mitigated") === "challenge") return "unknown";
    const xfo = res.headers.get("x-frame-options")?.toLowerCase() ?? "";
    if (/deny|sameorigin/.test(xfo)) return "blocked";
    if (cspBlocks(res.headers.get("content-security-policy"))) return "blocked";
    return res.ok ? "ok" : "unknown";
  } catch {
    return "unknown";
  }
}
