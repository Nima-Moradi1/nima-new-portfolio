"use client";

/**
 * The live part of the hero studio: the WebGL canvas plus its DOM controls.
 * HeroStudio loads this module (and with it three.js) only after the visitor
 * presses "Explore 3D".
 */

import { useInView, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTheme } from "@/components/theme/theme-provider";
import { ResumeDialog } from "@/components/ui/resume-dialog";
import { usePortfolio } from "@/content/use-portfolio";
import { useWebGLSupport } from "@/hooks/use-webgl-support";
import { StudioCanvas } from "./scene/studio-canvas";
import { StudioControls } from "./studio-controls";
import styles from "./studio.module.css";

/** The owner's portrait, shown in the wall frame. */
const PORTRAIT_URL = "/assets/nima-moradirad.jpg";

type InteractiveStudioProps = {
  /** The first complete frame is on screen. */
  onReady: () => void;
  /** WebGL is not available on this device. */
  onUnavailable: () => void;
};

export function InteractiveStudio({
  onReady,
  onUnavailable,
}: InteractiveStudioProps) {
  const root = useRef<HTMLDivElement>(null);
  const active = useInView(root);
  const supported = useWebGLSupport();
  const reducedMotion = useReducedMotion() ?? false;
  const { theme, toggleTheme } = useTheme();
  const { identity } = usePortfolio();
  const [live, setLive] = useState(false);
  const [resumeOpen, setResumeOpen] = useState(false);
  const [rotation, setRotation] = useState(0);

  useEffect(() => {
    if (supported === false) onUnavailable();
  }, [supported, onUnavailable]);

  const handleReady = useCallback(() => {
    setLive(true);
    onReady();
  }, [onReady]);
  const openResume = useCallback(() => setResumeOpen(true), []);
  const closeResume = useCallback(() => setResumeOpen(false), []);
  const rotate = useCallback(
    (direction: -1 | 1) => setRotation((value) => value + direction),
    [],
  );
  const openAbout = useCallback(() => {
    document.getElementById("about")?.scrollIntoView({
      behavior: reducedMotion ? "auto" : "smooth",
      block: "start",
    });
  }, [reducedMotion]);

  if (!supported) return null;

  return (
    <div ref={root} className={styles.interactive}>
      <StudioCanvas
        theme={theme}
        reducedMotion={reducedMotion}
        active={active}
        rotation={rotation}
        resumePreview={identity.resumePreview}
        portrait={PORTRAIT_URL}
        onReady={handleReady}
        onToggleTheme={toggleTheme}
        onOpenResume={openResume}
        onOpenAbout={openAbout}
      />
      {live ? (
        <StudioControls
          lampOn={theme === "dark"}
          onRotate={rotate}
          onToggleLamp={toggleTheme}
          onOpenResume={openResume}
        />
      ) : null}
      <ResumeDialog
        open={resumeOpen}
        resumeUrl={identity.resumeUrl}
        onClose={closeResume}
      />
    </div>
  );
}
