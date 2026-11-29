"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type Hls from "hls.js";
import type { PlayerTrack } from "./types";

export type RepeatMode = "off" | "all" | "one";

type PlayerState = {
  queue: PlayerTrack[];
  index: number;
  track: PlayerTrack | null;
  artist: string;
  playing: boolean;
  loading: boolean;
  started: boolean;
  error: string | null;
  currentTime: number;
  duration: number;
  volume: number;
  repeat: RepeatMode;
  shuffle: boolean;
  heroVisible: boolean;
};

type PlayerApi = PlayerState & {
  play: (index?: number) => void;
  /** Play a track, optionally replacing the queue (e.g. a release's tracklist). */
  playTrack: (track: PlayerTrack, queue?: PlayerTrack[]) => void;
  toggle: () => void;
  pause: () => void;
  next: () => void;
  prev: () => void;
  seek: (sec: number) => void;
  seekBy: (delta: number) => void;
  setVolume: (v: number) => void;
  /** off → repeat all → repeat one → shuffle → off */
  cycleMode: () => void;
  setHeroVisible: (v: boolean) => void;
  /** Fill `out` (0..1) with frequency levels; returns false when no analyser is available. */
  getLevels: (out: Float32Array) => boolean;
};

const Ctx = createContext<PlayerApi | null>(null);

export function usePlayer(): PlayerApi {
  const v = useContext(Ctx);
  if (!v) throw new Error("usePlayer outside PlayerProvider");
  return v;
}

async function fetchSrc(trackId: string): Promise<string> {
  const r = await fetch(`/api/stream/${trackId}/session`, { method: "POST", cache: "no-store" });
  if (!r.ok) throw new Error(r.status === 429 ? "rate" : "unavailable");
  const j = (await r.json()) as { src: string };
  return j.src;
}

export function PlayerProvider({
  queue: initialQueue,
  artist,
  children,
}: {
  queue: PlayerTrack[];
  artist: string;
  children: React.ReactNode;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const loadedId = useRef<string | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const freqBuf = useRef<Uint8Array<ArrayBuffer> | null>(null);
  const usingNative = useRef(false);
  const order = useRef<number[]>([]);

  // The server's hero queue, until the visitor picks something else (a release, a lab snippet).
  const [ownQueue, setQueue] = useState<PlayerTrack[] | null>(null);
  const queue = ownQueue ?? initialQueue;
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [started, setStarted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(0.8);
  const [repeat, setRepeat] = useState<RepeatMode>("off");
  const [shuffle, setShuffle] = useState(false);
  const [heroVisible, setHeroVisible] = useState(false);

  const track = queue[index] ?? null;

  /** Route the element through WebAudio for the visualizer (MSE playback only). */
  const ensureAnalyser = useCallback(() => {
    const el = audioRef.current;
    if (!el || analyserRef.current || usingNative.current) return;
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AC();
      const srcNode = ctx.createMediaElementSource(el);
      const an = ctx.createAnalyser();
      an.fftSize = 128;
      an.smoothingTimeConstant = 0.78;
      srcNode.connect(an);
      an.connect(ctx.destination);
      audioCtxRef.current = ctx;
      analyserRef.current = an;
      freqBuf.current = new Uint8Array(new ArrayBuffer(an.frequencyBinCount));
    } catch {
      /* visualizer falls back to a synthetic animation */
    }
  }, []);

  /** Attach a fresh tokenised source for `t`, resuming at `at` seconds. */
  const loadRef = useRef<(t: PlayerTrack, at?: number, autoplay?: boolean) => Promise<void>>(async () => {});
  const load = useCallback(async (t: PlayerTrack, at = 0, autoplay = true) => {
    const el = audioRef.current;
    if (!el) return;
    setLoading(true);
    setError(null);
    try {
      const src = await fetchSrc(t.id);
      const { default: HlsCtor } = await import("hls.js");
      hlsRef.current?.destroy();
      hlsRef.current = null;
      if (HlsCtor.isSupported()) {
        usingNative.current = false;
        const hls = new HlsCtor({ enableWorker: true, maxBufferLength: 30, startPosition: at });
        hls.on(HlsCtor.Events.ERROR, async (_e, data) => {
          // Expired token (403) or network hiccup: re-issue and resume where we were.
          if (data.fatal || data.response?.code === 403) {
            const pos = el.currentTime;
            const wasPlaying = !el.paused;
            hls.destroy();
            if (hlsRef.current === hls) hlsRef.current = null;
            try {
              await loadRef.current(t, pos, wasPlaying);
            } catch {
              setError("unavailable");
            }
          }
        });
        hls.loadSource(src);
        hls.attachMedia(el);
        hlsRef.current = hls;
      } else if (el.canPlayType("application/vnd.apple.mpegurl")) {
        usingNative.current = true;
        el.src = src;
        if (at) el.currentTime = at;
      } else {
        throw new Error("unsupported");
      }
      loadedId.current = t.id;
      if (autoplay) {
        ensureAnalyser();
        await audioCtxRef.current?.resume().catch(() => {});
        await el.play();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "unavailable");
      setPlaying(false);
    } finally {
      setLoading(false);
    }
  }, [ensureAnalyser]);
  useEffect(() => { loadRef.current = load; }, [load]);

  const startAt = useCallback((i: number, q = queue) => {
    const t = q[i];
    if (!t) return;
    setIndex(i);
    setStarted(true);
    setCurrentTime(0);
    setDuration(t.durationSec ?? 0);
    void load(t);
  }, [queue, load]);

  const play = useCallback((i?: number) => {
    const el = audioRef.current;
    if (!el || queue.length === 0) return;
    if (i !== undefined && (i !== index || loadedId.current !== queue[i]?.id)) return startAt(i);
    if (loadedId.current !== track?.id) return startAt(index);
    ensureAnalyser();
    void audioCtxRef.current?.resume();
    void el.play().catch(() => setPlaying(false));
  }, [queue, index, track, startAt, ensureAnalyser]);

  const pause = useCallback(() => audioRef.current?.pause(), []);
  const toggle = useCallback(() => (playing ? pause() : play()), [playing, pause, play]);

  const playTrack = useCallback((t: PlayerTrack, q?: PlayerTrack[]) => {
    const nq = q && q.length ? q : queue.some((x) => x.id === t.id) ? queue : [t, ...queue];
    const i = Math.max(0, nq.findIndex((x) => x.id === t.id));
    if (nq !== queue) setQueue(nq);
    if (loadedId.current === t.id && nq[i]?.id === track?.id) return play();
    startAt(i, nq);
  }, [queue, track, play, startAt]);

  const step = useCallback((dir: 1 | -1, auto = false) => {
    if (queue.length === 0) return;
    if (auto && repeat === "one") return startAt(index);
    if (shuffle && queue.length > 1) {
      if (order.current.length === 0) order.current = queue.map((_, i) => i).filter((i) => i !== index).sort(() => Math.random() - 0.5);
      return startAt(order.current.shift()!);
    }
    const n = index + dir;
    if (n >= queue.length) {
      if (auto && repeat === "off") { setPlaying(false); return; }
      return startAt(0);
    }
    startAt(n < 0 ? queue.length - 1 : n);
  }, [queue, index, repeat, shuffle, startAt]);

  const next = useCallback(() => step(1), [step]);
  const prev = useCallback(() => {
    const el = audioRef.current;
    // Like every hardware player: first press rewinds the current track.
    if (el && el.currentTime > 3) { el.currentTime = 0; return; }
    step(-1);
  }, [step]);

  const seek = useCallback((sec: number) => {
    const el = audioRef.current;
    if (!el || !Number.isFinite(sec)) return;
    el.currentTime = Math.max(0, Math.min(sec, (el.duration || duration || 0) - 0.25));
  }, [duration]);
  const seekBy = useCallback((d: number) => seek((audioRef.current?.currentTime ?? 0) + d), [seek]);

  const setVolume = useCallback((v: number) => {
    const nv = Math.max(0, Math.min(1, Math.round(v * 20) / 20));
    setVolumeState(nv);
    if (audioRef.current) audioRef.current.volume = nv;
  }, []);

  const cycleMode = useCallback(() => {
    order.current = [];
    if (!shuffle && repeat === "off") setRepeat("all");
    else if (!shuffle && repeat === "all") setRepeat("one");
    else if (!shuffle && repeat === "one") { setRepeat("off"); setShuffle(true); }
    else { setShuffle(false); setRepeat("off"); }
  }, [shuffle, repeat]);

  const getLevels = useCallback((out: Float32Array) => {
    const an = analyserRef.current;
    const buf = freqBuf.current;
    if (!an || !buf || !playing) return false;
    an.getByteFrequencyData(buf);
    const bins = buf.length;
    let sum = 0;
    for (let i = 0; i < out.length; i++) {
      // log-ish spread across the spectrum
      const a = Math.floor(Math.pow(i / out.length, 1.6) * bins * 0.85);
      const b = Math.max(a + 1, Math.floor(Math.pow((i + 1) / out.length, 1.6) * bins * 0.85));
      let m = 0;
      for (let j = a; j < b; j++) m = Math.max(m, buf[j]);
      out[i] = m / 255;
      sum += m;
    }
    return sum > 0;
  }, [playing]);

  // Element events → state.
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.volume = volume;
    const on = (ev: string, fn: () => void) => { el.addEventListener(ev, fn); return () => el.removeEventListener(ev, fn); };
    const offs = [
      on("play", () => setPlaying(true)),
      on("pause", () => setPlaying(false)),
      on("waiting", () => setLoading(true)),
      on("playing", () => setLoading(false)),
      on("timeupdate", () => setCurrentTime(el.currentTime)),
      on("durationchange", () => Number.isFinite(el.duration) && el.duration > 0 && setDuration(el.duration)),
    ];
    return () => offs.forEach((f) => f());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // "ended" depends on queue/repeat state, so it is bound separately.
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    const onEnded = () => step(1, true);
    el.addEventListener("ended", onEnded);
    return () => el.removeEventListener("ended", onEnded);
  }, [step]);

  // Lock screen / headset controls.
  useEffect(() => {
    if (!("mediaSession" in navigator) || !track) return;
    const ms = navigator.mediaSession;
    ms.metadata = new MediaMetadata({
      title: track.title,
      artist,
      album: track.release.title,
      artwork: track.release.coverUrl ? [{ src: track.release.coverUrl, sizes: "512x512" }] : [],
    });
    const set = (a: MediaSessionAction, h: MediaSessionActionHandler | null) => { try { ms.setActionHandler(a, h); } catch { /* unsupported */ } };
    set("play", () => play());
    set("pause", () => pause());
    set("nexttrack", () => next());
    set("previoustrack", () => prev());
    set("seekto", (d) => d.seekTime != null && seek(d.seekTime));
  }, [track, artist, play, pause, next, prev, seek]);

  useEffect(() => () => { hlsRef.current?.destroy(); void audioCtxRef.current?.close(); }, []);

  const api = useMemo<PlayerApi>(() => ({
    queue, index, track, artist, playing, loading, started, error, currentTime, duration, volume, repeat, shuffle, heroVisible,
    play, playTrack, toggle, pause, next, prev, seek, seekBy, setVolume, cycleMode, setHeroVisible, getLevels,
  }), [queue, index, track, artist, playing, loading, started, error, currentTime, duration, volume, repeat, shuffle, heroVisible,
    play, playTrack, toggle, pause, next, prev, seek, seekBy, setVolume, cycleMode, getLevels]);

  return (
    <Ctx.Provider value={api}>
      {children}
      {/* No controls, no download: the UI is ours, the source is an encrypted HLS stream. */}
      <audio
        ref={audioRef}
        preload="none"
        crossOrigin="anonymous"
        controlsList="nodownload noplaybackrate"
        onContextMenu={(e) => e.preventDefault()}
        hidden
      />
    </Ctx.Provider>
  );
}
