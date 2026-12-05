"use client";

import { ViewTransition } from "react";

/**
 * Shared-element morph for a release cover: the same `slug` on two pages makes
 * the cover grow/fly from one position to the other during navigation.
 * Names must be unique per page, so pass `off` for a duplicate.
 */
export function CoverMorph({ slug, off, children }: { slug: string; off?: boolean; children: React.ReactElement }) {
  if (off) return children;
  return (
    <ViewTransition name={`cover-${slug}`} share="cover-morph" default="none">
      {children}
    </ViewTransition>
  );
}
