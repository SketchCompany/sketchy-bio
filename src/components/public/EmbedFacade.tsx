"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Icon } from "./Icon";
import type { EmbedFit } from "@/lib/embeds";

// How far a player may be shrunk/enlarged to cover its tile before text gets silly.
// Covering wins over MAX_SCALE (a band is worse than slightly big text), except for
// players with a known flat background (`fit.bg`), which are centred on that colour.
const MIN_SCALE = 0.7;
const MAX_SCALE = 1.5;
// Must match `.sk-tile { border-radius }` in globals.css.
const TILE_RADIUS = 8;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Size the iframe so it covers the W×H tile completely. Fixed-layout players are
 * laid out at (close to) their native size and scaled with a transform, so there
 * is never a band of empty player background inside the tile. Players that draw
 * their own rounded card (Spotify, Apple Music) are over-scanned by a few pixels
 * so their corners fall outside the tile's clip: the tile alone owns border and
 * rounding.
 */
function fitStyle(fit: EmbedFit, W: number, H: number): CSSProperties {
  const fill: CSSProperties = { width: "100%", height: "100%" };
  if (fit.mode === "fill" || !W || !H) return fill;
  // Push the player's own rounded corners / border outside the tile's clip.
  const bleed =
    (fit.radius ? Math.max(0, fit.radius - TILE_RADIUS) + 1 : 0) + Math.ceil((fit.edge ?? 0) * MAX_SCALE);
  const clip = fit.edge ? `inset(${fit.edge}px)` : undefined;
  const bw = W + 2 * bleed;
  const bh = H + 2 * bleed;
  const base: CSSProperties = {
    position: "absolute",
    left: -bleed,
    top: -bleed,
    transformOrigin: "0 0",
    clipPath: clip,
  };
  if (fit.mode === "snap") {
    // Native height whose ratio to the tile height is closest to 1.
    const s = fit.heights.reduce((best, h) =>
      Math.abs(Math.log(bh / h)) < Math.abs(Math.log(bh / best)) ? h : best,
    );
    const byHeight = bh / s;
    const preferred = clamp(fit.minWidth ? Math.min(byHeight, bw / fit.minWidth) : byHeight, MIN_SCALE, MAX_SCALE);
    // The iframe stays at the player's native height: anything taller would be
    // painted by the provider's own page background. Without a known player
    // background, cover the tile; with one, keep the comfortable scale and let
    // the wrapper paint that colour around the centred player.
    const scale = fit.bg ? preferred : Math.max(preferred, byHeight);
    const top = fit.bg ? Math.max(0, (bh - s * scale) / 2) - bleed : -bleed;
    return { ...base, top, width: bw / scale, height: s, transform: `scale(${scale})` };
  }
  // Fixed box: scale so the native box covers the tile.
  const cover = Math.max(bw / fit.w, bh / fit.h);
  const scale = Math.max(cover, MIN_SCALE);
  if (!bleed && Math.abs(scale - 1) < 0.01) return fill;
  return { ...base, width: bw / scale, height: bh / scale, transform: `scale(${scale})` };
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
    <div
      ref={ref}
      // borderRadius + isolation: Safari otherwise leaks a transformed iframe past the rounded clip.
      style={{
        position: "absolute",
        inset: 0,
        overflow: "hidden",
        borderRadius: "inherit",
        isolation: "isolate",
        background: show && fit.mode === "snap" ? fit.bg : undefined,
      }}
    >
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
