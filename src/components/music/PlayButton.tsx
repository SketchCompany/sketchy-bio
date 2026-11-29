"use client";

import { usePlayer } from "@/components/player/PlayerProvider";
import { PlayerGlyph } from "@/components/player/PlayerGlyph";
import type { PlayerTrack } from "@/components/player/types";

/** Plays `track` in the global player (with `queue` as the new queue), or toggles it. */
export function PlayButton({ track, queue, label, pauseLabel, className = "sk-btn sk-btn-primary", children, size = 16 }: {
  track: PlayerTrack;
  queue?: PlayerTrack[];
  label: string;
  pauseLabel?: string;
  className?: string;
  children?: React.ReactNode;
  size?: number;
}) {
  const p = usePlayer();
  const current = p.track?.id === track.id && p.started;
  const isPlaying = current && p.playing;
  return (
    <button
      type="button"
      className={className}
      data-playing={isPlaying ? "true" : "false"}
      aria-label={children ? undefined : isPlaying ? pauseLabel ?? label : label}
      onClick={() => (current ? p.toggle() : p.playTrack(track, queue))}
    >
      <PlayerGlyph name={isPlaying ? "pause" : "play"} size={size} />
      {children}
    </button>
  );
}
