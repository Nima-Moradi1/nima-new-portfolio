"use client";

/**
 * PLACEHOLDER: the seated character (head, hair, face, torso, legs; no arms,
 * those live in ../arms). Replace the geometry; keep the export name, the
 * props type and the anchors from layout.ts (CHARACTER, SEAT).
 *
 * The final module reads `useStudio().runtime` in `useFrame` for blinking
 * (`elapsed`), small head movements and glances at `pointer`. It must stay
 * still when `reducedMotion` is true or `runtime.running` is false.
 */

import { BoxGeometry, SphereGeometry } from "three";
import { boxPart, cylinderPart, mergeParts, place, tubePart } from "../geometry";
import { CHARACTER } from "../layout";
import { useStudio } from "../studio-context";
import { useDisposable } from "../use-disposable";

// The character takes everything from the studio context today. The type is
// exported so the integration point stays stable if that ever changes.
export type CharacterProps = Record<string, never>;

function buildPlaceholder() {
  const { pelvis, neckBase, headCenter, headRadius } = CHARACTER;
  const [x] = pelvis;
  const headPose = [CHARACTER.restHeadPitch, CHARACTER.restHeadYaw, 0] as const;
  const parts = [
    boxPart([0.34, 0.16, 0.26], pelvis),
    boxPart(
      [0.38, neckBase[1] - pelvis[1] - 0.06, 0.22],
      [x, (pelvis[1] + neckBase[1]) / 2 + 0.03, (pelvis[2] + neckBase[2]) / 2],
    ),
    cylinderPart(0.05, 0.055, 0.09, [x, neckBase[1] + 0.035, neckBase[2]], 12),
    place(new SphereGeometry(headRadius, 20, 14).scale(0.92, 1.12, 1), headCenter, headPose),
    // A nose, only so the placeholder shows which way the head faces (-Z).
    place(new BoxGeometry(0.03, 0.035, 0.05).translate(0, -0.01, -headRadius), headCenter, headPose),
  ];
  for (const side of [-1, 1]) {
    const hipX = x + side * 0.09;
    const kneeX = x + side * 0.1;
    parts.push(
      tubePart([hipX, 0.53, pelvis[2] - 0.02], [kneeX, 0.5, 0.2], 0.075, 10),
      tubePart([kneeX, 0.5, 0.2], [kneeX, 0.09, 0.24], 0.055, 10),
      boxPart([0.095, 0.07, 0.25], [kneeX, 0.035, 0.17]),
    );
  }
  return mergeParts(parts);
}

export function Character() {
  const { materials } = useStudio();
  const geometry = useDisposable(buildPlaceholder);
  return (
    <mesh
      name="character-placeholder"
      geometry={geometry}
      material={materials.placeholder}
      castShadow
      receiveShadow
    />
  );
}
