"use client";

/**
 * Canvas lifecycle: report the first complete frame, and turn a lost WebGL
 * context into a render error so the shell's error boundary can show the
 * still image and the "unavailable" message.
 */

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef, useState } from "react";
import { useStudio } from "./studio-context";

/** Never wait longer than this for images or fonts before reporting ready. */
export const READY_TIMEOUT_MS = 3500;

export function FirstFrame({ onReady }: { onReady: () => void }) {
  const { runtime } = useStudio();
  const invalidate = useThree((state) => state.invalidate);
  const reported = useRef(false);
  const expired = useRef(false);
  const handle = useRef(0);

  useEffect(() => {
    reported.current = false;
    expired.current = false;
    invalidate();
    const timeout = window.setTimeout(() => {
      expired.current = true;
      invalidate();
    }, READY_TIMEOUT_MS);
    return () => {
      window.clearTimeout(timeout);
      window.cancelAnimationFrame(handle.current);
    };
  }, [invalidate]);

  useFrame(() => {
    if (reported.current) return;
    if (runtime.pendingLoads > 0 && !expired.current) return;
    reported.current = true;
    // Fiber draws after the frame callbacks, so the pixels exist one browser
    // frame later. Only then may the shell fade the still out.
    handle.current = window.requestAnimationFrame(() => {
      handle.current = 0;
      onReady();
    });
  });

  return null;
}

export function ContextLossGuard() {
  const canvas = useThree((state) => state.gl.domElement);
  const [lost, setLost] = useState(false);

  useEffect(() => {
    const onLost = () => setLost(true);
    canvas.addEventListener("webglcontextlost", onLost);
    return () => canvas.removeEventListener("webglcontextlost", onLost);
  }, [canvas]);

  if (lost) throw new Error("WebGL context lost");
  return null;
}
