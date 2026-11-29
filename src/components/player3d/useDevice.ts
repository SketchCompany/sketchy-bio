"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePlayer } from "@/components/player/PlayerProvider";
import type { DisplayState, DisplayView } from "./display";

export type DeviceButton = "menu" | "center" | "left" | "right" | "down" | "volUp" | "volDown" | "hold";

const HOLD_MS = 450;

/**
 * Hardware-player behaviour shared by the 3D model and the flat fallback:
 * menu navigation, hold-to-seek on the arrows, volume rocker and hold switch.
 */
export function useDevice(labels: DisplayState["labels"]) {
  const p = usePlayer();
  const [view, setView] = useState<DisplayView>("now");
  const [cursor, setCursor] = useState(0);
  const [locked, setLocked] = useState(false);
  const [pressed, setPressed] = useState<DeviceButton | null>(null);
  const toast = useRef<DisplayState["toast"]>(null);
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seekTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const seeked = useRef(false);
  const pRef = useRef(p);
  useEffect(() => { pRef.current = p; });

  const flash = useCallback((t: NonNullable<DisplayState["toast"]>["kind"], text?: string, ms = 1100) => {
    toast.current = { kind: t, text, until: Date.now() + ms };
  }, []);

  const buzz = () => { try { navigator.vibrate?.(8); } catch { /* not supported */ } };

  const clearTimers = () => {
    if (holdTimer.current) clearTimeout(holdTimer.current);
    if (seekTimer.current) clearInterval(seekTimer.current);
    holdTimer.current = null;
    seekTimer.current = null;
  };
  useEffect(() => clearTimers, []);

  const modeLabel = () => {
    const { repeat, shuffle } = pRef.current;
    // Shows the mode the button will switch to.
    if (!shuffle && repeat === "off") return "Repeat all";
    if (!shuffle && repeat === "all") return "Repeat one";
    if (!shuffle && repeat === "one") return "Shuffle";
    return "Normal";
  };

  const down = useCallback((b: DeviceButton) => {
    const pl = pRef.current;
    setPressed(b);
    buzz();
    if (b === "hold") {
      setLocked((l) => {
        flash("lock", l ? "Unlocked" : labels.locked);
        return !l;
      });
      return;
    }
    if (locked) { flash("lock"); return; }
    seeked.current = false;
    if ((b === "left" || b === "right") && view === "now" && pl.track) {
      // Long press scrubs instead of skipping.
      holdTimer.current = setTimeout(() => {
        seeked.current = true;
        seekTimer.current = setInterval(() => pRef.current.seekBy(b === "right" ? 5 : -5), 160);
      }, HOLD_MS);
    }
  }, [locked, view, flash, labels.locked]);

  const up = useCallback((b: DeviceButton) => {
    const pl = pRef.current;
    setPressed(null);
    clearTimers();
    if (b === "hold" || locked) return;
    const n = pl.queue.length;
    switch (b) {
      case "center":
        if (view === "menu" && n) {
          pl.play(cursor);
          setView("now");
        } else pl.toggle();
        break;
      case "menu":
        if (!n) return;
        setCursor(pl.index);
        setView((v) => (v === "menu" ? "now" : "menu"));
        break;
      case "left":
        if (view === "menu") setCursor((c) => (c - 1 + n) % Math.max(n, 1));
        else if (!seeked.current) pl.prev();
        break;
      case "right":
        if (view === "menu") setCursor((c) => (c + 1) % Math.max(n, 1));
        else if (!seeked.current) pl.next();
        break;
      case "down":
        if (view === "menu") setCursor((c) => (c + 1) % Math.max(n, 1));
        else { flash("mode", modeLabel()); pl.cycleMode(); }
        break;
      case "volUp":
        pl.setVolume(pl.volume + 0.1);
        flash("volume");
        break;
      case "volDown":
        pl.setVolume(pl.volume - 0.1);
        flash("volume");
        break;
    }
  }, [locked, view, cursor, flash]);

  /** Pointer left the button mid-press: cancel without firing. */
  const cancel = useCallback(() => {
    setPressed(null);
    clearTimers();
  }, []);

  /** Keyboard access for the focused player. */
  const onKeyDown = useCallback((e: React.KeyboardEvent) => {
    const map: Record<string, DeviceButton> = {
      " ": "center", Enter: "center", ArrowLeft: "left", ArrowRight: "right",
      ArrowUp: "volUp", ArrowDown: "volDown", m: "menu", Escape: "menu",
    };
    const b = map[e.key];
    // Real buttons inside the player handle their own Enter/Space.
    if (!b || (e.target as HTMLElement).closest("button")) return;
    if (e.key === "Escape" && view !== "menu") return;
    e.preventDefault();
    if (e.repeat) return;
    down(b);
    up(b);
  }, [down, up, view]);

  return { view, cursor, locked, pressed, toast, down, up, cancel, onKeyDown };
}
