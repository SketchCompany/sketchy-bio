"use client";

import Image from "next/image";
import Link from "next/link";
import { FitTitle } from "@/components/site/FitTitle";
import { CoverMorph } from "@/components/site/CoverMorph";
import { useState } from "react";
import { PlayButton } from "@/components/music/PlayButton";
import type { ReleaseSummary } from "@/components/music/ReleaseSummary";

/** Filterable cover grid; covers tilt toward the pointer like a record in your hand. */
export function Discography({ releases, filters, playLabel, morphSkip }: {
  releases: ReleaseSummary[];
  /** Slug whose cover morphs from elsewhere on the page (names must be unique). */
  morphSkip?: string;
  filters: { key: string; label: string }[];
  playLabel: string;
}) {
  const [filter, setFilter] = useState("ALL");
  const present = new Set(releases.map((r) => r.type));
  const tabs = filters.filter((f) => f.key === "ALL" || present.has(f.key));
  const shown = filter === "ALL" ? releases : releases.filter((r) => r.type === filter);

  return (
    <div>
      {tabs.length > 2 && (
        <div className="sk-filters" role="group" aria-label="Filter">
          {tabs.map((f) => (
            <button key={f.key} type="button" aria-pressed={filter === f.key} onClick={() => setFilter(f.key)}>
              {f.label}
            </button>
          ))}
        </div>
      )}
      <ul className="sk-disco">
        {shown.map((r) => (
          <li key={r.slug}>
            <TiltCard r={r} playLabel={playLabel} morph={r.slug !== morphSkip} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function TiltCard({ r, playLabel, morph }: { r: ReleaseSummary; playLabel: string; morph: boolean }) {
  const [t, setT] = useState({ x: 0, y: 0, on: false });
  return (
    <article
      className="sk-rcard"
      style={{ "--acc": r.accent, "--rx": `${t.y * -9}deg`, "--ry": `${t.x * 11}deg`, "--gx": `${50 + t.x * 50}%`, "--gy": `${50 + t.y * 50}%` } as React.CSSProperties}
      data-on={t.on ? "true" : "false"}
      onPointerMove={(e) => {
        if (e.pointerType !== "mouse") return;
        const b = e.currentTarget.getBoundingClientRect();
        setT({ x: (e.clientX - b.left) / b.width - 0.5, y: (e.clientY - b.top) / b.height - 0.5, on: true });
      }}
      onPointerLeave={() => setT({ x: 0, y: 0, on: false })}
    >
      <CoverMorph slug={r.slug} off={!morph}>
      <div className="sk-rcard-cover">
        {r.coverUrl ? <Image src={r.coverUrl} alt={`${r.title} – Cover`} fill sizes="(max-width: 480px) 46vw, (max-width: 860px) 30vw, 240px" /> : <span className="sk-rcard-ph" aria-hidden="true">{r.title.slice(0, 1)}</span>}
        <span className="sk-rcard-shine" aria-hidden="true" />
        {r.queue[0] && (
          <PlayButton track={r.queue[0]} queue={r.queue} label={`${playLabel}: ${r.title}`} className="sk-rcard-play" size={18} />
        )}
      </div>
      </CoverMorph>
      <FitTitle as="h3" text={r.title} min={11} max={20}><Link href={r.href} className="sk-stretch" data-morph>{r.title}</Link></FitTitle>
      <p className="sk-meta">{r.typeLabel} · {r.year}</p>
    </article>
  );
}
