"use client";

/**
 * Creates the per-mount scene state (runtime store, shared materials) and
 * publishes the studio context inside the canvas.
 */

import { useThree } from "@react-three/fiber";
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Theme } from "@/components/theme/theme-provider";
import { NO_SHADOW_LAYER } from "./layers";
import { createMaterialSet } from "./materials";
import { TIER_SETTINGS, type Tier } from "./quality";
import { createRuntime, holdReady, skipSnippet } from "./runtime";
import {
  StudioContext,
  type StudioActions,
  type StudioContextValue,
} from "./studio-context";
import { StudioDriver } from "./studio-driver";

export type StudioCallbacks = {
  onToggleTheme: () => void;
  onOpenResume: () => void;
  onOpenAbout: () => void;
};

type StudioProviderProps = StudioCallbacks & {
  theme: Theme;
  tier: Tier;
  reducedMotion: boolean;
  active: boolean;
  onSlow: () => void;
  children: ReactNode;
};

export function StudioProvider({
  theme,
  tier,
  reducedMotion,
  active,
  onSlow,
  onToggleTheme,
  onOpenResume,
  onOpenAbout,
  children,
}: StudioProviderProps) {
  const gl = useThree((state) => state.gl);
  const camera = useThree((state) => state.camera);
  const invalidate = useThree((state) => state.invalidate);
  const [runtime] = useState(() => createRuntime(theme, reducedMotion));
  const [shadowRevision, setShadowRevision] = useState(0);
  const materialSet = useMemo(
    () => createMaterialSet(Math.min(8, gl.capabilities.getMaxAnisotropy())),
    [gl],
  );
  useEffect(() => () => materialSet.dispose(), [materialSet]);

  // Decorative volumes live on their own layer so the contact-shadow bake
  // (which renders layer 0 only) skips them; the main camera sees both.
  useLayoutEffect(() => {
    camera.layers.enable(NO_SHADOW_LAYER);
  }, [camera]);

  // The callbacks change identity with the theme; the actions must not.
  const callbacks = useRef({ onToggleTheme, onOpenResume, onOpenAbout });
  useLayoutEffect(() => {
    callbacks.current = { onToggleTheme, onOpenResume, onOpenAbout };
  });

  const actions = useMemo<StudioActions>(
    () => ({
      toggleTheme: () => callbacks.current.onToggleTheme(),
      openResume: () => callbacks.current.onOpenResume(),
      openAbout: () => callbacks.current.onOpenAbout(),
      cycleSnippet: () => {
        skipSnippet(runtime);
        invalidate();
      },
      invalidate: () => invalidate(),
      rebakeShadows: () => setShadowRevision((revision) => revision + 1),
      beginLoad: () => {
        const release = holdReady(runtime);
        return () => {
          release();
          invalidate();
        };
      },
    }),
    [runtime, invalidate],
  );

  const value = useMemo<StudioContextValue>(
    () => ({
      theme,
      lampOn: theme === "dark",
      tier,
      settings: TIER_SETTINGS[tier],
      reducedMotion,
      active,
      materials: materialSet.materials,
      runtime,
      actions,
      shadowRevision,
    }),
    [
      theme,
      tier,
      reducedMotion,
      active,
      materialSet,
      runtime,
      actions,
      shadowRevision,
    ],
  );

  return (
    <StudioContext.Provider value={value}>
      <StudioDriver applyMaterials={materialSet.apply} onSlow={onSlow} />
      {children}
    </StudioContext.Provider>
  );
}
