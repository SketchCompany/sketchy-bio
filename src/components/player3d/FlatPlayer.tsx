"use client";

import { useEffect, useMemo, useRef } from "react";
import { usePlayer } from "@/components/player/PlayerProvider";
import { PlayerGlyph } from "@/components/player/PlayerGlyph";
import type { Dictionary } from "@/i18n/dictionaries";
import { DISPLAY_H, DISPLAY_W, drawDisplay, type DisplayState } from "./display";
import type { DeviceButton, useDevice } from "./useDevice";

/**
 * The same player drawn with CSS: the SSR poster while the 3D model loads,
 * and the full player when WebGL is missing or motion is reduced.
 */
export function FlatPlayer({ device, labels, fonts, dict, interactive }: {
  device: ReturnType<typeof useDevice>;
  labels: DisplayState["labels"];
  fonts: DisplayState["fonts"];
  dict: Dictionary["player"];
  interactive: boolean;
}) {
  const p = usePlayer();
  const canvas = useRef<HTMLCanvasElement>(null);
  const levels = useMemo(() => new Float32Array(28), []);
  const live = useRef({ p, device, labels, fonts });
  useEffect(() => { live.current = { p, device, labels, fonts }; });

  useEffect(() => {
    if (!interactive) return;
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    let last = 0;
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      if (t - last < 40) return;
      last = t;
      const { p: pl, device: dv, labels: lb, fonts: fo } = live.current;
      const hasLevels = pl.getLevels(levels);
      drawDisplay(ctx, {
        track: pl.track, queue: pl.queue, index: pl.index, playing: pl.playing, loading: pl.loading, error: pl.error,
        time: pl.currentTime, duration: pl.duration, volume: pl.volume, repeat: pl.repeat, shuffle: pl.shuffle,
        view: dv.view, cursor: dv.cursor, locked: dv.locked, toast: dv.toast.current,
        artist: pl.artist, labels: lb, fonts: fo, levels, hasLevels,
      }, Date.now());
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [interactive, levels]);

  const key = (b: DeviceButton, label: string, cls: string, glyph: React.ReactNode) => (
    <button
      type="button"
      className={`sk-fp-key ${cls}`}
      aria-label={label}
      data-down={device.pressed === b ? "true" : "false"}
      tabIndex={interactive ? 0 : -1}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture?.(e.pointerId); device.down(b); }}
      onPointerUp={() => device.up(b)}
      onPointerCancel={device.cancel}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (!e.repeat) { device.down(b); device.up(b); } } }}
    >
      {glyph}
    </button>
  );

  return (
    <div className="sk-fp" data-locked={device.locked ? "true" : "false"}>
      <div className="sk-fp-top">
        <span className="sk-fp-jack" aria-hidden="true" />
        {key("hold", dict.hold, "sk-fp-hold", <span className="sk-fp-hold-knob" aria-hidden="true" />)}
      </div>
      <div className="sk-fp-side">
        {key("volUp", dict.volumeUp, "sk-fp-vol", <PlayerGlyph name="plus" size={12} />)}
        {key("volDown", dict.volumeDown, "sk-fp-vol", <PlayerGlyph name="minus" size={12} />)}
      </div>
      <div className="sk-fp-screen">
        <canvas ref={canvas} width={DISPLAY_W} height={DISPLAY_H} aria-hidden="true" />
      </div>
      <div className="sk-fp-pad">
        {key("menu", dict.menu, "sk-fp-up", <span className="sk-fp-menu">MENU</span>)}
        {key("right", dict.next, "sk-fp-right", <PlayerGlyph name="next" size={16} />)}
        {key("down", dict.shuffle, "sk-fp-down", <PlayerGlyph name="repeat" size={16} />)}
        {key("left", dict.prev, "sk-fp-left", <PlayerGlyph name="prev" size={16} />)}
        {key("center", p.playing ? dict.pause : dict.play, "sk-fp-center", <PlayerGlyph name={p.playing ? "pause" : "play"} size={20} />)}
      </div>
      <div className="sk-fp-brand" aria-hidden="true">{p.artist}</div>
    </div>
  );
}
