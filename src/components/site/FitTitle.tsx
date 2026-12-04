"use client";

import { useEffect, useRef } from "react";

type Tag = "h1" | "h2" | "h3";

/**
 * A heading sized so its longest word fits the available width, between `min`
 * px and its CSS size (further capped by `max` if given). The display face (BBH Bartle) is so wide that fixed sizes
 * break long words on narrow columns; this keeps words whole and only wraps
 * between them. `text` is what gets measured (children may wrap it in a link).
 * If even `min` is too big, the line is cut with an ellipsis instead of broken.
 */
export function FitTitle({ as: Tag = "h2", text, min, max, className, id, style, children }: {
  as?: Tag; text: string; min: number; max?: number; className?: string; id?: string; style?: React.CSSProperties; children?: React.ReactNode;
}) {
  const ref = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ctx = document.createElement("canvas").getContext("2d");
    if (!ctx) return;
    const words = text.split(/\s+/).filter(Boolean);
    let frame = 0;

    const fit = () => {
      // Start from the size CSS (or the style prop) gives, so responsive clamps keep working.
      el.style.fontSize = typeof style?.fontSize === "number" ? `${style.fontSize}px` : (style?.fontSize ?? "");
      const cs = getComputedStyle(el);
      const cssSize = parseFloat(cs.fontSize) || 16;
      ctx.font = `${cs.fontStyle} ${cs.fontWeight} 100px ${cs.fontFamily}`;
      // letter-spacing scales with the size; measure it as a fraction of 1em.
      const lsEm = (parseFloat(cs.letterSpacing) || 0) / (parseFloat(cs.fontSize) || 1);
      const widest = Math.max(1, ...words.map((w) => ctx.measureText(w).width + w.length * lsEm * 100));
      const avail = el.clientWidth;
      if (!avail) return;
      const ideal = (avail / widest) * 100 * 0.97; // small safety margin for rendering differences
      const cap = Math.min(cssSize, max ?? Infinity);
      const size = Math.max(Math.min(min, cap), Math.min(cap, Math.floor(ideal)));
      el.style.fontSize = `${size}px`;
      if (ideal < Math.min(min, cap)) el.dataset.fitClip = "";
      else delete el.dataset.fitClip;
    };
    const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(fit); };

    schedule();
    document.fonts?.ready.then(schedule);
    const ro = new ResizeObserver(schedule);
    ro.observe(el);
    return () => { cancelAnimationFrame(frame); ro.disconnect(); };
  }, [text, min, max, style?.fontSize]);

  return <Tag ref={ref} id={id} className={className} style={style}>{children ?? text}</Tag>;
}
