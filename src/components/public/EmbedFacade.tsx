"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Icon } from "./Icon";
import type { EmbedFit } from "@/lib/embeds";

// How far a player may be shrunk/enlarged to cover its tile before text gets silly.
const MIN_SCALE = 0.7;
const MAX_SCALE = 1.5;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Size the iframe so it covers the W×H tile exactly. Fixed-layout players are
 * laid out at (close to) their native size and scaled with a transform, so
 * there is never a band of empty player background inside the tile.
 */
function fitStyle(fit: EmbedFit, W: number, H: number): CSSProperties {
  const fill: CSSProperties = { width: "100%", height: "100%" };
  if (fit.mode === "fill" || !W || !H) return fill;
  if (fit.mode === "snap") {
    // Native height whose ratio to the tile height is closest to 1.
    const s = fit.heights.reduce((best, h) =>
      Math.abs(Math.log(H / h)) < Math.abs(Math.log(H / best)) ? h : best,
    );
    const byHeight = H / s;
    const scale = clamp(fit.minWidth ? Math.min(byHeight, W / fit.minWidth) : byHeight, MIN_SCALE, MAX_SCALE);
    // Keep the iframe at exactly the player's native height: anything taller is
    // painted by the provider's own page background. If the scaled player is
    // shorter than the tile, centre it and let the tile surface show around it.
    const top = Math.max(0, (H - s * scale) / 2);
    return {
      position: "absolute",
      left: 0,
      top,
      width: W / scale,
      height: s,
      transform: `scale(${scale})`,
      transformOrigin: "0 0",
    };
  }
  // Fixed box: scale so the native box covers the tile.
  const scale = clamp(Math.max(W / fit.w, H / fit.h), MIN_SCALE, MAX_SCALE);
  if (Math.abs(scale - 1) < 0.01) return fill;
  return {
    width: W / scale,
    height: H / scale,
    transform: `scale(${scale})`,
    transformOrigin: "0 0",
  };
}

/**
 * Renders a lightweight placeholder and only mounts the real <iframe> once the
 * tile scrolls near the viewport (or the visitor clicks). This keeps embed
 * scripts off the main thread at load — important on a Raspberry Pi.
 */
export function EmbedFacade({
  src,
  title,
  kicker,
  icon,
  fit = { mode: "fill" },
}: {
  src: string;
  title: string;
  kicker: string;
  icon: string;
  fit?: EmbedFit;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [show, setShow] = useState(false);
  const [box, setBox] = useState({ w: 0, h: 0 });

  // Track the tile's size so the player re-fits on resize / breakpoint changes.
  useEffect(() => {
    const el = ref.current;
    if (!el || fit.mode === "fill") return;
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setBox((b) => (b.w === width && b.h === height ? b : { w: width, h: height }));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [fit.mode]);

  useEffect(() => {
    if (show) return;
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShow(true);
          io.disconnect();
        }
      },
      { rootMargin: "300px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [show]);

  return (
    <div ref={ref} style={{ position: "absolute", inset: 0, overflow: "hidden" }}>
      {show ? (
        <iframe
          src={src}
          title={title}
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
          allow="autoplay; encrypted-media; fullscreen; picture-in-picture; clipboard-write"
          style={{
            ...fitStyle(fit, box.w, box.h),
            border: 0,
            display: "block",
            // The page is color-scheme: dark; without this, light embed documents get
            // an opaque white canvas wherever the player itself doesn't paint.
            colorScheme: "normal",
            background: "transparent",
          }}
        />
      ) : (
        <button
          type="button"
          onClick={() => setShow(true)}
          aria-label={`Load ${title}`}
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            border: 0,
            background: "transparent",
            cursor: "pointer",
            padding: 17,
            textAlign: "left",
          }}
        >
          <div className="sk-skel" />
          <div style={{ position: "relative", zIndex: 1 }} className="sk-kicker">
            <Icon name={icon} /> {kicker}
          </div>
          <div
            style={{
              position: "absolute",
              inset: 0,
              display: "grid",
              placeItems: "center",
              zIndex: 1,
            }}
          >
            <span className="sk-vplay">
              <Icon name="play" width={16} height={16} />
            </span>
          </div>
        </button>
      )}
    </div>
  );
}
