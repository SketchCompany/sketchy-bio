"use client";

import Image from "next/image";
import { motion } from "motion/react";
import { useRef, useState } from "react";
import { PlayButton } from "@/components/music/PlayButton";
import type { PlayerTrack } from "@/components/player/types";

export type LabCard = {
  id: string;
  kind: "NOTE" | "IMAGE" | "SNIPPET";
  title: string;
  text: string | null;
  mediaUrl: string | null;
  x: number;
  y: number;
  rotation: number;
  color: string;
  playerTrack: PlayerTrack | null;
};

const COLORS: Record<string, string> = { pink: "var(--sk-pink)", violet: "var(--sk-violet)", edge: "var(--sk-edge)", paper: "#efe7d6", ink: "#111" };

/**
 * The experimental sketchbook: fragments pinned on a board that visitors can
 * pick up and toss around. Positions are stored as % of the board.
 */
export function LabBoard({ items, playLabel, dragHint, compact = false }: { items: LabCard[]; playLabel: string; dragHint: string; compact?: boolean }) {
  const board = useRef<HTMLDivElement>(null);
  const [top, setTop] = useState<string | null>(null);
  const [z, setZ] = useState<Record<string, number>>({});

  return (
    <div ref={board} className={`sk-lab${compact ? " sk-lab-compact" : ""}`}>
      <span className="sk-lab-hint" aria-hidden="true">↔ {dragHint}</span>
      {items.map((it, i) => (
        <motion.div
          key={it.id}
          className={`sk-lab-item sk-lab-${it.kind.toLowerCase()}`}
          style={{ left: `${it.x}%`, top: `${it.y}%`, zIndex: z[it.id] ?? i + 1, "--lc": COLORS[it.color] ?? COLORS.pink } as React.CSSProperties}
          initial={{ rotate: it.rotation, opacity: 0, scale: 0.9 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ type: "spring", stiffness: 260, damping: 22, delay: i * 0.04 }}
          drag
          dragConstraints={board}
          dragElastic={0.18}
          dragTransition={{ power: 0.35, timeConstant: 240 }}
          whileDrag={{ scale: 1.06, rotate: it.rotation * 0.3, cursor: "grabbing" }}
          onPointerDown={() => {
            setTop(it.id);
            setZ((m) => ({ ...m, [it.id]: Math.max(items.length, ...Object.values(m)) + 1 }));
          }}
          data-top={top === it.id ? "true" : "false"}
        >
          <span className="sk-lab-tape" aria-hidden="true" />
          {it.kind === "IMAGE" && it.mediaUrl && (
            <div className="sk-lab-img">
              <Image src={it.mediaUrl} alt={it.title || ""} fill sizes="220px" draggable={false} />
            </div>
          )}
          {it.title && <h3>{it.title}</h3>}
          {it.text && <p>{it.text}</p>}
          {it.kind === "SNIPPET" && it.playerTrack && (
            <PlayButton track={it.playerTrack} label={`${playLabel}: ${it.playerTrack.title}`} className="sk-btn sk-btn-ghost sk-lab-play">
              <span>{playLabel}</span>
            </PlayButton>
          )}
        </motion.div>
      ))}
    </div>
  );
}
