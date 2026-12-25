"use client";

import { useEffect } from "react";
import { observeSections } from "@/lib/section-spy";

/**
 * The scroll behaviours of the chrome, as one client leaf mounted by the
 * header (which every page renders):
 * - marks the current section in the navigation (always);
 * - drives the progress bar and the reveals ONLY where CSS scroll and view
 *   timelines are missing. Those two fallbacks are separate chunks, so a
 *   browser that animates from CSS never downloads them.
 */
export function ScrollEffects() {
  useEffect(() => {
    const cleanups: Array<() => void> = [observeSections()];
    let cancelled = false;

    if (!CSS.supports("animation-timeline: scroll()")) {
      const bar = document.querySelector<HTMLElement>("[data-scroll-progress]");
      if (bar) {
        void import("@/lib/scroll-progress").then((module) => {
          if (!cancelled) cleanups.push(module.startScrollProgress(bar));
        });
      }
    }

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (!reducedMotion && !CSS.supports("animation-timeline: view()")) {
      void import("@/lib/reveal").then((module) => {
        if (!cancelled) cleanups.push(module.observeReveals());
      });
    }

    return () => {
      cancelled = true;
      for (const cleanup of cleanups) cleanup();
    };
  }, []);

  return null;
}
