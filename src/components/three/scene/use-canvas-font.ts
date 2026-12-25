"use client";

import { useEffect, useRef, useState } from "react";
import { useStudio } from "./studio-context";

export type CanvasFont = {
  /** A value for `CanvasRenderingContext2D.font`'s family part. */
  family: string;
  /** False until the web font can actually be drawn. Repaint when it flips. */
  ready: boolean;
};

/**
 * Canvas text cannot read CSS variables and does not wait for web fonts, so
 * the first paint would silently use a fallback face. This resolves one of
 * the site's font variables (set by next/font on <html>), loads it, holds
 * the scene's ready signal meanwhile and re-renders the caller when the font
 * is drawable.
 *
 *   const font = useCanvasFont("--font-geist-mono", "monospace");
 *   // paint with `600 34px ${font.family}`; repaint when font.ready flips
 */
export function useCanvasFont(cssVariable: string, fallback: string): CanvasFont {
  const { actions } = useStudio();
  const [font, setFont] = useState<CanvasFont>({ family: fallback, ready: false });
  const release = useRef<(() => void) | null>(null);

  useEffect(() => {
    let cancelled = false;
    const done = actions.beginLoad();
    release.current = done;
    const resolved = getComputedStyle(document.documentElement)
      .getPropertyValue(cssVariable)
      .trim();
    const family = resolved ? `${resolved}, ${fallback}` : fallback;
    const finish = () => {
      if (!cancelled) setFont({ family, ready: true });
    };
    // Both weights the editor and the key legends use.
    Promise.all([
      document.fonts.load(`400 16px ${family}`, "Aa0{}"),
      document.fonts.load(`600 16px ${family}`, "Aa0{}"),
    ]).then(finish, finish);
    return () => {
      cancelled = true;
      done();
    };
  }, [cssVariable, fallback, actions]);

  // Release the hold after the caller has re-rendered with the real font.
  useEffect(() => {
    if (!font.ready) return;
    release.current?.();
    actions.invalidate();
  }, [font.ready, actions]);

  return font;
}
