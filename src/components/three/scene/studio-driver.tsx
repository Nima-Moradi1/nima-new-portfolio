"use client";

/**
 * The single frame driver.
 *
 * It runs before every other `useFrame` callback and is the only place that
 * keeps the demand-driven loop alive. Each frame it steps the runtime store
 * (typing clock, sampled typing state, theme tween), repaints the shared
 * palette when it changed, and asks for the next frame only while something
 * is still moving.
 *
 * The clock stops when the panel is off screen, the tab is hidden, the
 * visitor prefers reduced motion, or nobody has touched the page for a
 * while. Orbit, hover and theme changes still render through `invalidate`.
 */

import { useFrame, useThree, type RootState } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { Color } from "three";
import type { PaletteMix } from "./palette";
import { createFrameMonitor } from "./quality";
import { noteActivity, stepRuntime, type FrameInput } from "./runtime";
import { useStudio } from "./studio-context";

/** Priority of the driver; module callbacks use the default 0 and run later. */
export const DRIVER_PRIORITY = -100;

const ACTIVITY_EVENTS = [
  "pointermove",
  "pointerdown",
  "keydown",
  "wheel",
  "touchstart",
  "scroll",
] as const;

type StudioDriverProps = {
  applyMaterials: (mix: PaletteMix) => void;
  onSlow: () => void;
};

/** Scene-level values that follow the palette: clear colour, IBL, exposure. */
function applyScenePalette(state: RootState, palette: PaletteMix, clear: Color) {
  const tone = palette.colors.background;
  clear.setRGB(tone.r, tone.g, tone.b);
  state.scene.background = clear;
  state.scene.environmentIntensity = palette.scalars.environmentIntensity;
  state.gl.toneMappingExposure = palette.scalars.exposure;
}

export function StudioDriver({ applyMaterials, onSlow }: StudioDriverProps) {
  const { runtime, lampOn, reducedMotion, active } = useStudio();
  const invalidate = useThree((state) => state.invalidate);
  const visible = useRef(true);
  const applied = useRef(0);
  const monitor = useRef(createFrameMonitor());
  const clear = useRef(new Color());
  const input = useRef<FrameInput>({
    frameDelta: 0,
    now: 0,
    active,
    visible: true,
    reducedMotion,
    lampOn,
  });

  useEffect(() => {
    const wake = () => {
      noteActivity(runtime, performance.now());
      if (!runtime.running) invalidate();
    };
    const onVisibility = () => {
      visible.current = document.visibilityState === "visible";
      if (visible.current) wake();
    };
    onVisibility();
    for (const name of ACTIVITY_EVENTS) {
      window.addEventListener(name, wake, { passive: true });
    }
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      for (const name of ACTIVITY_EVENTS) {
        window.removeEventListener(name, wake);
      }
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [runtime, invalidate]);

  // Coming back on screen, a theme switch or a motion preference change all
  // need at least one fresh frame.
  useEffect(() => {
    invalidate();
  }, [active, lampOn, reducedMotion, invalidate]);

  useFrame((state, frameDelta) => {
    const frame = input.current;
    frame.frameDelta = frameDelta;
    frame.now = performance.now();
    frame.active = active;
    frame.visible = visible.current;
    frame.reducedMotion = reducedMotion;
    frame.lampOn = lampOn;
    const { running, tweening } = stepRuntime(runtime, frame);

    // Also true on the very first frame, and after drei's Environment has
    // reset the scene's environment intensity on mount.
    if (applied.current !== runtime.paletteVersion) {
      applied.current = runtime.paletteVersion;
      applyMaterials(runtime.palette);
      applyScenePalette(state, runtime.palette, clear.current);
    }

    if (running && monitor.current.push(runtime.delta)) onSlow();
    if (running || tweening) state.invalidate();
  }, DRIVER_PRIORITY);

  return null;
}
