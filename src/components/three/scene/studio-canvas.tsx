"use client";

/**
 * The WebGL canvas of the hero studio. This module and everything it imports
 * (three.js, React Three Fiber, drei) is loaded only after the visitor
 * presses "Explore 3D".
 */

import { Canvas } from "@react-three/fiber";
import { useCallback, useState } from "react";
import { NeutralToneMapping } from "three";
import type { Theme } from "@/components/theme/theme-provider";
import { getWebGLRendererName } from "@/hooks/use-webgl-support";
import {
  TIER_SETTINGS,
  isSoftwareRenderer,
  isTier,
  pickTier,
  readDeviceSignals,
  stepDown,
  type Tier,
} from "./quality";
import { StudioProvider, type StudioCallbacks } from "./studio-provider";
import { StudioScene } from "./studio-scene";
import { CAMERA } from "./views";

export type StudioCanvasProps = StudioCallbacks & {
  theme: Theme;
  reducedMotion: boolean;
  /** False while the panel is off screen. */
  active: boolean;
  rotation: number;
  resumePreview: string;
  portrait: string;
  /** The first complete frame is on screen. */
  onReady: () => void;
};

type TierChoice = {
  tier: Tier;
  /** A tier forced for screenshots never steps down. */
  locked: boolean;
};

function initialTier(): TierChoice {
  if (process.env.NODE_ENV !== "production") {
    const forced = (window as { __STUDIO_TIER__?: unknown }).__STUDIO_TIER__;
    if (isTier(forced)) return { tier: forced, locked: true };
  }
  const signals = readDeviceSignals(
    window,
    isSoftwareRenderer(getWebGLRendererName()),
  );
  return { tier: pickTier(signals), locked: false };
}

export function StudioCanvas({
  theme,
  reducedMotion,
  active,
  rotation,
  resumePreview,
  portrait,
  onReady,
  onToggleTheme,
  onOpenResume,
  onOpenAbout,
}: StudioCanvasProps) {
  const [{ tier }, setChoice] = useState<TierChoice>(initialTier);
  const settings = TIER_SETTINGS[tier];
  const lowerTier = useCallback(
    () =>
      setChoice((choice) =>
        choice.locked ? choice : { ...choice, tier: stepDown(choice.tier) },
      ),
    [],
  );

  return (
    <Canvas
      aria-hidden="true"
      frameloop="demand"
      dpr={settings.dpr as [number, number]}
      shadows={settings.shadows ? "percentage" : false}
      gl={{
        antialias: settings.antialias,
        powerPreference: settings.powerPreference,
        stencil: false,
        // The room always paints an opaque background, so the browser can
        // composite the canvas without blending it over the page.
        alpha: false,
      }}
      camera={{
        position: CAMERA.position as [number, number, number],
        fov: CAMERA.fov,
        near: CAMERA.near,
        far: CAMERA.far,
      }}
      onCreated={({ gl }) => {
        // Keeps the site colours (the lime signal, the wood) true to their
        // tokens; ACES would desaturate and darken them.
        gl.toneMapping = NeutralToneMapping;
      }}
    >
      <StudioProvider
        theme={theme}
        tier={tier}
        reducedMotion={reducedMotion}
        active={active}
        onSlow={lowerTier}
        onToggleTheme={onToggleTheme}
        onOpenResume={onOpenResume}
        onOpenAbout={onOpenAbout}
      >
        <StudioScene
          rotation={rotation}
          resumePreview={resumePreview}
          portrait={portrait}
          onReady={onReady}
        />
      </StudioProvider>
    </Canvas>
  );
}
