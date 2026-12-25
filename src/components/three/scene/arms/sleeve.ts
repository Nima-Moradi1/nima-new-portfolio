/**
 * The short sleeve of the T-shirt: a shoulder cap and a loose tube that ends
 * in a folded hem half way down the upper arm. It is lathed around +Y, which
 * the renderer points from the shoulder at the elbow.
 */

import { LatheGeometry, Vector2, type BufferGeometry } from "three";
import { ARM } from "../layout";
import { SHOULDER_RADIUS } from "./hand-model";

/** Where the hem sits, as a share of the upper arm. */
export const SLEEVE_SHARE = 0.5;

export function buildSleeveGeometry(segments: number): BufferGeometry {
  const length = ARM.upper * SLEEVE_SHARE;
  const radius = SHOULDER_RADIUS + 0.0125;
  // Radius, then distance along the arm. Rising Y faces outwards; the last
  // points turn back up inside the tube, so the hem has an inner face and
  // the sleeve never shows a paper-thin edge.
  const profile: readonly (readonly [number, number])[] = [
    [0, -radius * 0.9],
    [radius * 0.4, -radius * 0.83],
    [radius * 0.72, -radius * 0.63],
    [radius * 0.92, -radius * 0.35],
    [radius, 0],
    [radius, length * 0.35],
    [radius * 0.975, length * 0.75],
    [radius * 0.965, length - 0.006],
    [radius * 0.97, length - 0.002],
    [radius * 0.945, length],
    [radius * 0.89, length - 0.001],
    [radius * 0.86, length - 0.012],
  ];
  return new LatheGeometry(
    profile.map(([r, y]) => new Vector2(r, y)),
    segments,
  );
}
