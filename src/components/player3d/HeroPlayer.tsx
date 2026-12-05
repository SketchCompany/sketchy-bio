"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import { usePlayer } from "@/components/player/PlayerProvider";
import type { Dictionary } from "@/i18n/dictionaries";
import { FlatPlayer } from "./FlatPlayer";
import { useDevice, type DeviceButton } from "./useDevice";
import type { SceneColors } from "./PlayerScene";
import type { DisplayState } from "./display";
import { releaseSuffix } from "@/components/player/types";

const PlayerScene = dynamic(() => import("./PlayerScene"), { ssr: false });

function webglOk() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

function readColors(el: Element): SceneColors {
  const cs = getComputedStyle(el);
  const v = (n: string, f: string) => cs.getPropertyValue(n).trim() || f;
  return {
    body: v("--sk-pinkDeep", "#7E1257"),
    face: v("--sk-surface", "#17131E"),
    accent: v("--sk-pink", "#C21A83"),
    pad: v("--sk-edge", "#40308F"),
    text: v("--sk-text", "#F4EEF9"),
  };
}

function readFonts(): DisplayState["fonts"] {
  const cs = getComputedStyle(document.documentElement);
  return {
    mono: cs.getPropertyValue("--font-mono").trim() || "ui-monospace, monospace",
    body: cs.getPropertyValue("--font-body").trim() || "system-ui, sans-serif",
    display: cs.getPropertyValue("--font-display").trim() || "sans-serif",
    displayStyle: cs.getPropertyValue("--sk-display-style").trim() || "normal",
  };
}

export function HeroPlayer({ dict, hero }: { dict: Dictionary["player"]; hero: Dictionary["hero"] }) {
  const p = usePlayer();
  const labels = useMemo(() => ({ tracks: dict.tracks, noMusic: hero.noMusic, locked: dict.locked, tapToPlay: hero.tapToPlay }), [dict, hero]);
  const device = useDevice(labels);
  const wrap = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<"flat" | "3d">("flat");
  const [ready, setReady] = useState(false);
  const [visible, setVisible] = useState(true);
  const [colors, setColors] = useState<SceneColors | null>(null);
  const [fonts, setFonts] = useState<DisplayState["fonts"]>({ mono: "ui-monospace, monospace", display: "sans-serif" });
  const [coarse, setCoarse] = useState(false);
  const { setHeroVisible } = p;

  // Decide on 3D once the page is idle, so the hero text paints first.
  useEffect(() => {
    if (!wrap.current) return;
    setColors(readColors(wrap.current));
    setFonts(readFonts());
    setCoarse(window.matchMedia("(pointer: coarse)").matches);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || !webglOk()) return;
    const ric = window.requestIdleCallback ?? ((cb: () => void) => setTimeout(cb, 300));
    const id = ric(() => setMode("3d"), { timeout: 1500 } as IdleRequestOptions);
    return () => (window.cancelIdleCallback ?? clearTimeout)(id as number);
  }, []);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      setVisible(e.isIntersecting);
      setHeroVisible(e.isIntersecting);
    }, { threshold: 0.15 });
    io.observe(el);
    return () => { io.disconnect(); setHeroVisible(false); };
  }, [setHeroVisible]);

  const keys: { b: DeviceButton; label: string }[] = [
    { b: "center", label: p.playing ? dict.pause : dict.play },
    { b: "left", label: dict.prev },
    { b: "right", label: dict.next },
    { b: "menu", label: dict.menu },
    { b: "down", label: dict.shuffle },
    { b: "volUp", label: dict.volumeUp },
    { b: "volDown", label: dict.volumeDown },
    { b: "hold", label: dict.hold },
  ];

  const show3d = mode === "3d" && colors;

  return (
    <div
      ref={wrap}
      className="sk-hplayer"
      data-ready={ready ? "true" : "false"}
      role="group"
      aria-roledescription={hero.playerLabel}
      aria-label={hero.playerLabel}
      tabIndex={0}
      onKeyDown={device.onKeyDown}
    >
      <div className="sk-hplayer-glow" aria-hidden="true" style={{ background: p.track?.release.accent }} />
      <div className="sk-hplayer-flat" aria-hidden={show3d && ready ? true : undefined}>
        <FlatPlayer device={device} labels={labels} fonts={fonts} dict={dict} interactive={!(show3d && ready)} />
      </div>
      {show3d && (
        <div className="sk-hplayer-3d">
          <PlayerScene
            device={device}
            colors={colors}
            labels={labels}
            fonts={fonts}
            artist={p.artist}
            active={visible}
            coarse={coarse}
            onReady={() => setReady(true)}
          />
        </div>
      )}
      {/* Keyboard / screen-reader access to every hardware key of the 3D model. */}
      {show3d && ready && (
        <div className="sr-only">
          {keys.map(({ b, label }) => (
            <button key={b} type="button" onClick={() => { device.down(b); device.up(b); }}>{label}</button>
          ))}
        </div>
      )}
      <p className="sr-only" aria-live="polite">
        {p.track ? `${p.playing ? dict.nowPlaying : dict.pause}: ${p.track.title}${releaseSuffix(p.track) ? ` – ${releaseSuffix(p.track)}` : ""}` : ""}
      </p>
    </div>
  );
}
