"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Dictionary } from "@/i18n/dictionaries";
import { stripLocale, localePath } from "@/i18n/config";
import { formatDuration } from "@/lib/i18n";
import { usePlayer } from "./PlayerProvider";
import { PlayerGlyph } from "./PlayerGlyph";
import { releaseSuffix } from "./types";

/** Slim bottom bar that takes over once the hero player is out of sight. */
export function MiniPlayer({ dict }: { dict: Dictionary["player"] }) {
  const p = usePlayer();
  const pathname = usePathname();
  const { lang } = stripLocale(pathname);
  const show = p.started && p.track && !p.heroVisible;
  if (!p.track) return null;
  const pct = p.duration ? (p.currentTime / p.duration) * 100 : 0;

  return (
    <div className="sk-mini" data-show={show ? "true" : "false"} aria-hidden={!show} style={{ "--acc": p.track.release.accent } as React.CSSProperties}>
      <div className="sk-mini-bar" style={{ width: `${pct}%` }} />
      <Link href={localePath(lang, `/music/${p.track.release.slug}`)} className="sk-mini-meta" tabIndex={show ? 0 : -1}>
        <span className="sk-mini-cover">
          {p.track.release.coverUrl && <Image src={p.track.release.coverUrl} alt="" fill sizes="44px" />}
        </span>
        <span className="sk-mini-text">
          <b>{p.track.title}</b>
          <small>{p.artist}{releaseSuffix(p.track) ? ` · ${releaseSuffix(p.track)}` : ""}</small>
        </span>
      </Link>
      <span className="sk-mini-time">{formatDuration(p.currentTime)} / {formatDuration(p.duration)}</span>
      <div className="sk-mini-ctrl">
        <button type="button" onClick={p.prev} aria-label={dict.prev} tabIndex={show ? 0 : -1}><PlayerGlyph name="prev" /></button>
        <button type="button" className="sk-mini-play" onClick={p.toggle} aria-label={p.playing ? dict.pause : dict.play} tabIndex={show ? 0 : -1}>
          <PlayerGlyph name={p.playing ? "pause" : "play"} />
        </button>
        <button type="button" onClick={p.next} aria-label={dict.next} tabIndex={show ? 0 : -1}><PlayerGlyph name="next" /></button>
      </div>
    </div>
  );
}
