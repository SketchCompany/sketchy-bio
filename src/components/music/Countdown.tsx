"use client";

import { useEffect, useState } from "react";

/** Live countdown to a release date (rendered as a <time> for crawlers). */
export function Countdown({ to, labels }: { to: string; labels: { d: string; h: string; m: string; s: string } }) {
  const target = new Date(to).getTime();
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 1000);
    return () => { clearTimeout(first); clearInterval(id); };
  }, []);
  const diff = Math.max(0, target - (now ?? target));
  const parts = [
    [Math.floor(diff / 864e5), labels.d],
    [Math.floor(diff / 36e5) % 24, labels.h],
    [Math.floor(diff / 6e4) % 60, labels.m],
    [Math.floor(diff / 1e3) % 60, labels.s],
  ] as const;
  return (
    <time className="sk-countdown" dateTime={to} suppressHydrationWarning>
      {parts.map(([n, l]) => (
        <span key={l}>
          <b suppressHydrationWarning>{now === null ? "––" : String(n).padStart(2, "0")}</b>
          <small>{l}</small>
        </span>
      ))}
    </time>
  );
}
