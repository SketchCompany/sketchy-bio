"use client";

import Image from "next/image";
import { useState } from "react";
import { youtubeId } from "@/lib/embeds";

/**
 * Click-to-load YouTube player. The thumbnail goes through next/image (fetched
 * server-side), so visitors only talk to YouTube after they press play.
 */
export function VideoFacade({ url, title, playLabel }: { url: string; title: string; playLabel: string }) {
  const id = youtubeId(url);
  const [on, setOn] = useState(false);
  const [thumbOk, setThumbOk] = useState(true);
  if (!id) return null;
  return (
    <div className="sk-video">
      {on ? (
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`}
          title={title}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
        />
      ) : (
        <button type="button" onClick={() => setOn(true)} aria-label={`${playLabel}: ${title}`}>
          {thumbOk && (
            <Image src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`} alt="" fill sizes="(max-width: 700px) 86vw, 520px" onError={() => setThumbOk(false)} />
          )}
          <span className="sk-vplay" aria-hidden="true">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
          </span>
        </button>
      )}
    </div>
  );
}
