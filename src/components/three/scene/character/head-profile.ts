/**
 * The bare head form: a stack of horizontal cross-sections from the crown to
 * the underside of the chin.
 *
 * Coordinates are "face space", in metres, with the origin at the head
 * centre: x to his right, y up, f forwards out of the face. (The scene's
 * head group uses z = -f.) Each section is two half super-ellipses that
 * share their widest point: a front half that reaches `front` on the centre
 * line and a back half that reaches `back`. Typing the three outlines a
 * sculptor would draw (the silhouette from the front, the profile and the
 * back of the skull) row by row keeps the proportions readable and
 * reviewable, which a displacement formula would not.
 *
 * This is a stylised likeness of the owner built from his portrait, not a
 * scan: the numbers are adult anthropometric averages nudged towards the
 * photo (full cheeks, broad jaw, high forehead).
 */

import { createCurve } from "./curve";

/** y, half width, front, back, widest-point depth, front power, back power. */
const ROWS: readonly (readonly number[])[] = [
  [0.11, 0, -0.008, -0.008, -0.008, 2, 2], // crown pole
  [0.1065, 0.028, 0.026, -0.044, -0.009, 2, 2],
  [0.097, 0.049, 0.052, -0.07, -0.01, 2.05, 2],
  [0.083, 0.064, 0.071, -0.088, -0.01, 2.15, 2.05],
  [0.066, 0.0735, 0.083, -0.098, -0.01, 2.25, 2.1], // hairline
  [0.046, 0.078, 0.0895, -0.103, -0.01, 2.35, 2.15],
  [0.026, 0.0795, 0.092, -0.104, -0.009, 2.45, 2.2],
  [0.012, 0.0785, 0.0925, -0.102, -0.008, 2.55, 2.2], // brows
  [0.002, 0.077, 0.092, -0.099, -0.007, 2.6, 2.2],
  [-0.008, 0.0755, 0.0905, -0.095, -0.006, 2.6, 2.2], // eyes
  [-0.018, 0.0745, 0.0895, -0.09, -0.005, 2.6, 2.2],
  [-0.028, 0.0735, 0.09, -0.084, -0.004, 2.6, 2.15], // cheekbones
  [-0.038, 0.072, 0.091, -0.076, -0.002, 2.55, 2.1],
  [-0.048, 0.0715, 0.092, -0.066, 0.001, 2.5, 2.1], // base of the nose
  [-0.058, 0.0695, 0.093, -0.052, 0.006, 2.5, 2.05],
  [-0.068, 0.067, 0.093, -0.034, 0.012, 2.5, 2], // mouth
  [-0.078, 0.064, 0.0915, -0.014, 0.02, 2.45, 2],
  [-0.088, 0.0595, 0.089, 0.006, 0.03, 2.4, 2],
  [-0.098, 0.053, 0.0885, 0.024, 0.042, 2.3, 2], // chin
  [-0.108, 0.043, 0.086, 0.04, 0.054, 2.15, 2],
  [-0.116, 0.028, 0.079, 0.054, 0.064, 2, 2],
  [-0.121, 0, 0.068, 0.068, 0.068, 2, 2], // pole under the chin
];

const KNOTS = ROWS.map((_, index) => index / (ROWS.length - 1));
const column = (index: number, flatEnds = false) =>
  createCurve(
    KNOTS,
    ROWS.map((row) => row[index]!),
    flatEnds,
  );

// Height is flat at both poles so the crown and the chin close round.
const heightAt = column(0, true);
const halfWidthAt = column(1);
const frontAt = column(2);
const backAt = column(3);
const centreAt = column(4);
const frontPowerAt = column(5);
const backPowerAt = column(6);

export const HEAD_TOP = ROWS[0]![0]!;
export const HEAD_BOTTOM = ROWS[ROWS.length - 1]![0]!;

export type Section = {
  y: number;
  halfWidth: number;
  front: number;
  back: number;
  /** Depth (f) of the widest point, where the two halves meet. */
  centre: number;
  frontPower: number;
  backPower: number;
};

export function createSection(): Section {
  return {
    y: 0,
    halfWidth: 0,
    front: 0,
    back: 0,
    centre: 0,
    frontPower: 2,
    backPower: 2,
  };
}

/** The cross-section at row parameter `t`: 0 is the crown, 1 the chin pole. */
export function sectionAt(t: number, out: Section): Section {
  out.y = heightAt(t);
  out.halfWidth = halfWidthAt(t);
  out.front = frontAt(t);
  out.back = backAt(t);
  out.centre = centreAt(t);
  out.frontPower = frontPowerAt(t);
  out.backPower = backPowerAt(t);
  return out;
}

/** Row parameter of a height (the inverse of the height column). */
export function rowOf(y: number): number {
  if (y >= HEAD_TOP) return 0;
  if (y <= HEAD_BOTTOM) return 1;
  let low = 0;
  let high = 1;
  for (let step = 0; step < 26; step++) {
    const middle = (low + high) / 2;
    if (heightAt(middle) > y) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}

export type RingPoint = { x: number; f: number };

/**
 * Point of a section at polar angle `angle` around its widest point:
 * 0 is straight ahead, +PI/2 his right, PI the back of the head. Sampling by
 * polar angle (not by the super-ellipse parameter) keeps vertices evenly
 * spaced across the centre line, where the nose and the lips need them.
 */
export function ringPoint(
  section: Section,
  angle: number,
  out: RingPoint,
): RingPoint {
  const sine = Math.sin(angle);
  const cosine = Math.cos(angle);
  if (section.halfWidth < 1e-6) {
    out.x = 0;
    out.f = section.centre;
    return out;
  }
  const forwards = cosine >= 0;
  const depth = forwards
    ? section.front - section.centre
    : section.centre - section.back;
  const power = forwards ? section.frontPower : section.backPower;
  const radius = Math.pow(
    Math.pow(Math.abs(sine) / section.halfWidth, power) +
      Math.pow(Math.abs(cosine) / Math.max(depth, 1e-6), power),
    -1 / power,
  );
  out.x = radius * sine;
  out.f = section.centre + radius * cosine;
  return out;
}

/**
 * Depth of the bare front half at lateral offset `x`: the same surface as
 * `ringPoint`, written as a height field so features can be sculpted on it.
 */
export function frontDepth(section: Section, x: number): number {
  if (section.halfWidth < 1e-6) return section.centre;
  const q = Math.min(1, Math.abs(x) / section.halfWidth);
  const power = section.frontPower;
  return (
    section.centre +
    (section.front - section.centre) *
      Math.pow(1 - Math.pow(q, power), 1 / power)
  );
}
