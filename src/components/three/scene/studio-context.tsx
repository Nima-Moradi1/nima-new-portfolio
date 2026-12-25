"use client";

/**
 * The one context every scene module reads.
 *
 * It carries what changes rarely (theme, lamp state, quality tier, reduced
 * motion) plus stable handles: the shared materials, the ref-based runtime
 * store and the actions. A theme switch re-renders consumers once; the tween
 * that follows runs entirely in `runtime` and never touches React.
 */

import { createContext, useContext } from "react";
import type { Theme } from "@/components/theme/theme-provider";
import type { StudioMaterials } from "./materials";
import type { Tier, TierSettings } from "./quality";
import type { StudioRuntime } from "./runtime";

export type StudioActions = {
  /** Toggle the site theme: the lamp is on in the dark theme. */
  toggleTheme: () => void;
  /** Open the résumé dialog. */
  openResume: () => void;
  /** Scroll the page to the About section. */
  openAbout: () => void;
  /** Skip the typing clock to the next snippet. */
  cycleSnippet: () => void;
  /**
   * Ask for one more frame. With `frameloop="demand"` nothing renders unless
   * someone calls this: call it after any visual change outside `useFrame`.
   */
  invalidate: () => void;
  /** Re-bake the contact shadows after static geometry changed or loaded. */
  rebakeShadows: () => void;
  /**
   * Hold the "scene is ready" signal while something loads asynchronously
   * (an image, a web font). Call the returned function once, after the
   * result is on screen; the hold also expires on its own after a few
   * seconds, so a slow or failed request never blocks the scene.
   */
  beginLoad: () => () => void;
};

export type StudioContextValue = {
  theme: Theme;
  /** The desk lamp is on exactly when the site is in the dark theme. */
  lampOn: boolean;
  tier: Tier;
  settings: TierSettings;
  reducedMotion: boolean;
  /** False while the panel is off screen or the tab is hidden. */
  active: boolean;
  materials: StudioMaterials;
  runtime: StudioRuntime;
  actions: StudioActions;
  /** Changes when the contact shadows must be baked again. */
  shadowRevision: number;
};

export const StudioContext = createContext<StudioContextValue | null>(null);

export function useStudio(): StudioContextValue {
  const value = useContext(StudioContext);
  if (!value) throw new Error("useStudio must be used inside the studio canvas");
  return value;
}
