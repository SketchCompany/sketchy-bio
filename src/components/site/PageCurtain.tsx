"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

type Phase = "idle" | "in" | "hold" | "out";

const IN_MS = 420;
const OUT_MS = 520;
const MAX_WAIT_MS = 6000;

/** Links that should not get the curtain: other origins, non-page routes, opt-outs. */
function curtainTarget(e: MouseEvent): string | null {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return null;
  const a = (e.target as Element | null)?.closest?.("a");
  if (!a || !a.href) return null;
  if ((a.target && a.target !== "_self") || a.hasAttribute("download") || "morph" in a.dataset || "noCurtain" in a.dataset) return null;
  const url = new URL(a.href, location.href);
  if (url.origin !== location.origin) return null;
  if (/^\/(admin|api|uploads|_next)(\/|$)/.test(url.pathname) || /\.[a-z0-9]+$/i.test(url.pathname)) return null;
  if (url.pathname === location.pathname) return null; // hash links and the current page
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return null;
  return url.pathname + url.search + url.hash;
}

/**
 * Page change "curtain": a black panel slides in from the right with a spinning
 * CD (logo on the label), the next page loads underneath, then it slides out to
 * the left. Release covers skip it and morph instead (see CoverMorph).
 */
export function PageCurtain({ logoUrl, loadingLabel }: { logoUrl: string; loadingLabel: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const [phase, setPhase] = useState<Phase>("idle");
  const busy = useRef<{ from: string; closed: boolean; arrived: boolean } | null>(null);
  const timers = useRef<number[]>([]);

  const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); };

  const reveal = () => {
    if (!busy.current) return;
    busy.current = null;
    // Open only once any view transition of the swap is over (it paints above
    // everything), and after the new page has painted a frame under the curtain.
    const vt = (document as Document & { activeViewTransition?: { finished: Promise<void> } | null }).activeViewTransition;
    (vt?.finished ?? Promise.resolve()).catch(() => {}).finally(() => requestAnimationFrame(() => {
      setPhase("out");
      later(() => {
        setPhase("idle");
        document.documentElement.classList.remove("sk-curtain-on");
      }, OUT_MS);
    }));
  };

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const href = curtainTarget(e);
      if (!href) return;
      // Take over from <Link>: it skips navigation once the default is prevented.
      e.preventDefault();
      e.stopPropagation();
      if (busy.current) return;
      busy.current = { from: location.pathname, closed: false, arrived: false };
      document.documentElement.classList.add("sk-curtain-on");
      setPhase("in");
      later(() => {
        if (!busy.current) return;
        busy.current.closed = true;
        setPhase("hold");
        router.push(href);
        if (busy.current.arrived) reveal();
      }, IN_MS);
      later(reveal, IN_MS + MAX_WAIT_MS); // never leave the screen covered
    };
    const pending = timers.current;
    window.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("click", onClick, true);
      pending.forEach(clearTimeout);
    };
    // reveal/later only touch refs and state setters, which are stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);

  // The new route rendered: open the curtain once it is fully closed.
  useEffect(() => {
    const b = busy.current;
    if (!b || pathname === b.from) return;
    b.arrived = true;
    if (b.closed) reveal();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  return (
    <>
      <div className="sk-curtain" data-phase={phase} aria-hidden="true">
        <div className="sk-curtain-panel">
          <div className="sk-cd">
            <div className="sk-cd-disc">
              <div className="sk-cd-label" style={{ "--logo": `url("/_next/image?url=${encodeURIComponent(logoUrl)}&w=384&q=75")` } as React.CSSProperties} />
            </div>
          </div>
        </div>
      </div>
      <p className="sr-only" role="status" aria-live="polite">{phase === "in" || phase === "hold" ? loadingLabel : ""}</p>
    </>
  );
}
