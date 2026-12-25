/**
 * Closed-form inverse kinematics for one finger of three bones.
 *
 * A finger has more joints than a target has constraints, so the last joint
 * gets a fixed bend, which turns the last two bones into one rigid piece.
 * What remains is the classic two-bone problem (see ../ik.ts): the middle
 * joint lies on a circle around the knuckle-to-tip axis and the `pole` picks
 * the point that arches away from the palm. No iteration, no allocation.
 */

import { clamp } from "../math";

/** Numbers per finger in a joint buffer: knuckle, two joints, tip. */
export const FINGER_STRIDE = 12;

/**
 * Solve the finger whose knuckle is already stored at `joints[at..at + 2]`
 * and write its two joints and its tip after it. Returns true when the
 * target was out of reach and the tip had to stop short of it.
 */
export function solveFinger(
  joints: Float32Array,
  at: number,
  targetX: number,
  targetY: number,
  targetZ: number,
  first: number,
  second: number,
  third: number,
  tipBend: number,
  poleX: number,
  poleY: number,
  poleZ: number,
): boolean {
  const kx = joints[at]!;
  const ky = joints[at + 1]!;
  const kz = joints[at + 2]!;
  let ax = targetX - kx;
  let ay = targetY - ky;
  let az = targetZ - kz;
  let distance = Math.hypot(ax, ay, az);
  // Distance from the first joint to the tip across the bent last joint.
  const far = Math.sqrt(
    second * second + third * third + 2 * second * third * Math.cos(tipBend),
  );
  const reach = (first + far) * 0.995;
  const minimum = Math.abs(first - far) * 1.01 + 1e-5;
  const clamped = distance > reach || distance < minimum;
  if (distance < 1e-7) {
    ax = 0;
    ay = -1;
    az = 0;
    distance = 1;
  }
  const span = clamp(distance, minimum, reach);
  ax /= distance;
  ay /= distance;
  az /= distance;

  const along = poleX * ax + poleY * ay + poleZ * az;
  let bx = poleX - ax * along;
  let by = poleY - ay * along;
  let bz = poleZ - az * along;
  let bend = Math.hypot(bx, by, bz);
  if (bend < 1e-7) {
    // The pole is parallel to the finger: any perpendicular will do.
    bx = Math.abs(ay) < 0.9 ? 0 : 1;
    by = Math.abs(ay) < 0.9 ? 1 : 0;
    bz = 0;
    const fallback = bx * ax + by * ay;
    bx -= ax * fallback;
    by -= ay * fallback;
    bz -= az * fallback;
    bend = Math.hypot(bx, by, bz);
  }
  bx /= bend;
  by /= bend;
  bz /= bend;

  const foot = (first * first - far * far + span * span) / (2 * span);
  const height = Math.sqrt(Math.max(0, first * first - foot * foot));
  const jx = kx + ax * foot + bx * height;
  const jy = ky + ay * foot + by * height;
  const jz = kz + az * foot + bz * height;
  const tx = kx + ax * span;
  const ty = ky + ay * span;
  const tz = kz + az * span;

  // The second bone leaves the line to the tip by the angle the bent last
  // joint demands, turning back towards the first bone so the finger curls
  // one way only.
  const dx = (tx - jx) / far;
  const dy = (ty - jy) / far;
  const dz = (tz - jz) / far;
  const ux = (jx - kx) / first;
  const uy = (jy - ky) / first;
  const uz = (jz - kz) / first;
  const dot = ux * dx + uy * dy + uz * dz;
  let ex = ux - dx * dot;
  let ey = uy - dy * dot;
  let ez = uz - dz * dot;
  const side = Math.hypot(ex, ey, ez);
  if (side < 1e-7) {
    ex = bx;
    ey = by;
    ez = bz;
  } else {
    ex /= side;
    ey /= side;
    ez /= side;
  }
  const angle = Math.asin(clamp((third * Math.sin(tipBend)) / far, -1, 1));
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);

  joints[at + 3] = jx;
  joints[at + 4] = jy;
  joints[at + 5] = jz;
  joints[at + 6] = jx + (dx * cos + ex * sin) * second;
  joints[at + 7] = jy + (dy * cos + ey * sin) * second;
  joints[at + 8] = jz + (dz * cos + ez * sin) * second;
  joints[at + 9] = tx;
  joints[at + 10] = ty;
  joints[at + 11] = tz;
  return clamped;
}
