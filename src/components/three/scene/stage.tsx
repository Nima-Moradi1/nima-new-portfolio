"use client";

/**
 * The root group of everything in the room. It swivels by a fraction of a
 * degree towards the pointer for a sense of depth, pivoting on the camera
 * target so the composition never drifts. The parallax is off on the low
 * tier, for touch and under reduced motion, and it eases back to zero when
 * the pointer leaves, so the resting frame always matches the still image.
 */

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef, type ReactNode } from "react";
import type { Group } from "three";
import { CAMERA } from "./views";
import { damp } from "./math";
import { setPointer } from "./runtime";
import { useStudio } from "./studio-context";

const MAX_YAW = 0.014;
const MAX_PITCH = 0.007;
const SETTLED = 0.00004;

export function Stage({ children }: { children: ReactNode }) {
  const { runtime, settings, reducedMotion } = useStudio();
  const invalidate = useThree((state) => state.invalidate);
  const surface = useThree((state) => state.gl.domElement);
  const pivot = useRef<Group>(null);
  const enabled = settings.ambientMotion && !reducedMotion;

  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      const bounds = surface.getBoundingClientRect();
      setPointer(
        runtime,
        ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
        -(((event.clientY - bounds.top) / bounds.height) * 2 - 1),
        true,
      );
      invalidate();
    };
    const onLeave = () => {
      setPointer(runtime, 0, 0, false);
      invalidate();
    };
    surface.addEventListener("pointermove", onMove, { passive: true });
    surface.addEventListener("pointerleave", onLeave, { passive: true });
    return () => {
      surface.removeEventListener("pointermove", onMove);
      surface.removeEventListener("pointerleave", onLeave);
      setPointer(runtime, 0, 0, false);
    };
  }, [runtime, surface, invalidate]);

  useFrame((_, delta) => {
    const group = pivot.current;
    if (!group) return;
    const { pointer } = runtime;
    const follow = enabled && pointer.inside;
    const yaw = follow ? pointer.x * MAX_YAW : 0;
    const pitch = follow ? -pointer.y * MAX_PITCH : 0;
    const dy = yaw - group.rotation.y;
    const dx = pitch - group.rotation.x;
    if (Math.abs(dx) < SETTLED && Math.abs(dy) < SETTLED) return;
    if (!enabled) {
      group.rotation.set(0, 0, 0);
      return;
    }
    const step = Math.min(delta, 0.05);
    group.rotation.y = damp(group.rotation.y, yaw, 6, step);
    group.rotation.x = damp(group.rotation.x, pitch, 6, step);
    invalidate();
  });

  const [x, y, z] = CAMERA.target;
  return (
    <group ref={pivot} position={[x, y, z]}>
      <group name="stage" position={[-x, -y, -z]}>
        {children}
      </group>
    </group>
  );
}
