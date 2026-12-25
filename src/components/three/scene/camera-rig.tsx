"use client";

/**
 * Camera placement and orbit.
 *
 * The camera never moves on its own: visitors rotate it by dragging or with
 * the Rotate buttons, inside limits that keep the room's two walls behind
 * the desk. Zoom and pan are off, so the page keeps its wheel and its
 * vertical touch scroll (see the `touch-action` rule in studio.module.css).
 */

import { OrbitControls } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { useEffect, useRef, type ComponentRef } from "react";
import { CAMERA, ORBIT, clampAzimuth } from "./views";
import { useStudio } from "./studio-context";

type CameraRigProps = {
  /** Net number of "Rotate right" presses minus "Rotate left" presses. */
  rotation: number;
};

export function CameraRig({ rotation }: CameraRigProps) {
  const { reducedMotion } = useStudio();
  const invalidate = useThree((state) => state.invalidate);
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  const applied = useRef(rotation);

  useEffect(() => {
    const steps = rotation - applied.current;
    applied.current = rotation;
    const orbit = controls.current;
    if (!steps || !orbit) return;
    // "Rotate right" turns the room to the right, exactly like dragging to
    // the right: the camera's azimuth decreases.
    orbit.setAzimuthalAngle(
      clampAzimuth(orbit.getAzimuthalAngle() - steps * ORBIT.step),
    );
    invalidate();
  }, [rotation, invalidate]);

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      target={CAMERA.target as [number, number, number]}
      enablePan={false}
      enableZoom={false}
      enableDamping={!reducedMotion}
      dampingFactor={0.14}
      rotateSpeed={ORBIT.rotateSpeed}
      minAzimuthAngle={ORBIT.minAzimuth}
      maxAzimuthAngle={ORBIT.maxAzimuth}
      minPolarAngle={ORBIT.minPolar}
      maxPolarAngle={ORBIT.maxPolar}
    />
  );
}
