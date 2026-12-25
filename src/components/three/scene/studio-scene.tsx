"use client";

/**
 * The scene graph: which object modules exist and how they are wired.
 * Positions come from layout.ts and state from the studio context, so this
 * file stays a plain list.
 */

import { useThree } from "@react-three/fiber";
import { useEffect } from "react";
import { Arms } from "./arms";
import { CameraRig } from "./camera-rig";
import { Chair } from "./chair";
import { Character } from "./character";
import { ContactShadows } from "./contact-shadows";
import { Desk } from "./desk";
import { Keyboard } from "./keyboard";
import { Lamp } from "./lamp";
import { ContextLossGuard, FirstFrame } from "./lifecycle";
import { Lighting } from "./lighting";
import { Monitor } from "./monitor";
import { StudioProps } from "./props";
import { Room } from "./room";
import { Stage } from "./stage";
import { useStudio } from "./studio-context";

export type StudioSceneProps = {
  /** Net "Rotate right" presses minus "Rotate left" presses. */
  rotation: number;
  resumePreview: string;
  portrait: string;
  onReady: () => void;
};

/** Installs `window.__studio` in development; compiled away in production. */
function DevelopmentHandle() {
  const { runtime, tier } = useStudio();
  const get = useThree((state) => state.get);
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") {
      let uninstall: (() => void) | undefined;
      let cancelled = false;
      void import("./debug-handle").then((module) => {
        if (!cancelled) {
          uninstall = module.installDebugHandle({ get, runtime, tier });
        }
      });
      return () => {
        cancelled = true;
        uninstall?.();
      };
    }
  }, [get, runtime, tier]);
  return null;
}

export function StudioScene({
  rotation,
  resumePreview,
  portrait,
  onReady,
}: StudioSceneProps) {
  const { lampOn, actions } = useStudio();
  return (
    <>
      <CameraRig rotation={rotation} />
      <Stage>
        <Lighting />
        <Room />
        <Desk />
        <Chair />
        <Character />
        <Arms />
        <Keyboard />
        <Monitor onCycle={actions.cycleSnippet} />
        <Lamp lit={lampOn} onToggle={actions.toggleTheme} />
        <StudioProps
          resumePreview={resumePreview}
          portrait={portrait}
          onOpenResume={actions.openResume}
          onOpenAbout={actions.openAbout}
        />
        <ContactShadows />
      </Stage>
      <FirstFrame onReady={onReady} />
      <ContextLossGuard />
      <DevelopmentHandle />
    </>
  );
}
