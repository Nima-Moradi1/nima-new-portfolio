"use client";

/**
 * PLACEHOLDER: the ergonomic office chair (padded or mesh back with a
 * headrest, armrests, gas lift, five-star base with casters). Replace the
 * geometry; keep the export name, the props type and SEAT from layout.ts.
 * The seat cushion's top centre is SEAT.position and the chair faces -Z.
 */

import { boxPart, cylinderPart, mergeParts, tubePart } from "./geometry";
import { SEAT } from "./layout";
import { useStudio } from "./studio-context";
import { useDisposable } from "./use-disposable";

export type ChairProps = Record<string, never>;

function buildPlaceholder() {
  const [x, y, z] = SEAT.position;
  const parts = [
    boxPart([0.48, 0.07, 0.46], [x, y - 0.035, z]),
    boxPart([0.44, 0.58, 0.05], [x, y + 0.36, z + 0.25], [0.12, 0, 0]),
    boxPart([0.27, 0.13, 0.05], [x, y + 0.79, z + 0.3], [0.12, 0, 0]),
    cylinderPart(0.03, 0.03, y - 0.15, [x, 0.08 + (y - 0.15) / 2, z], 12),
  ];
  for (const side of [-1, 1]) {
    parts.push(
      boxPart([0.06, 0.03, 0.26], [x + side * 0.28, y + 0.2, z + 0.04]),
      tubePart([x + side * 0.28, y - 0.03, z + 0.08], [x + side * 0.28, y + 0.19, z + 0.08], 0.014, 8),
    );
  }
  for (let spoke = 0; spoke < 5; spoke++) {
    const angle = (spoke / 5) * Math.PI * 2 + 0.3;
    const tipX = x + Math.sin(angle) * 0.31;
    const tipZ = z + Math.cos(angle) * 0.31;
    parts.push(
      tubePart([x, 0.085, z], [tipX, 0.07, tipZ], 0.018, 8),
      cylinderPart(0.03, 0.03, 0.05, [tipX, 0.03, tipZ], 10, [0, 0, Math.PI / 2]),
    );
  }
  return mergeParts(parts);
}

export function Chair() {
  const { materials } = useStudio();
  const geometry = useDisposable(buildPlaceholder);
  return (
    <mesh
      name="chair-placeholder"
      geometry={geometry}
      material={materials.placeholder}
      castShadow
      receiveShadow
    />
  );
}
