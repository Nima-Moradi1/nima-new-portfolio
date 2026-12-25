/**
 * Closed-form two-bone inverse kinematics (shoulder, elbow, wrist).
 *
 * Given where the shoulder is and where the wrist must be, the elbow lies on
 * a circle around the shoulder-wrist axis; the `pole` hint picks the point of
 * that circle that bends towards it (outwards and down for a typist). No
 * iteration, no allocation: results are written into `out`.
 */

export type MutableVec3 = [number, number, number];
type ReadVec3 = readonly [number, number, number];

export type TwoBoneResult = {
  elbow: MutableVec3;
  /** The wrist actually reached; equals the target unless it is out of reach. */
  wrist: MutableVec3;
  /** True when the target was further than the arm and had to be clamped. */
  clamped: boolean;
};

export function createTwoBoneResult(): TwoBoneResult {
  return { elbow: [0, 0, 0], wrist: [0, 0, 0], clamped: false };
}

/**
 * @param shoulder  Fixed start of the upper bone.
 * @param target    Desired wrist position.
 * @param upper     Length of the upper bone (shoulder to elbow).
 * @param lower     Length of the lower bone (elbow to wrist).
 * @param pole      Direction the elbow should bend towards (need not be unit).
 */
export function solveTwoBone(
  shoulder: ReadVec3,
  target: ReadVec3,
  upper: number,
  lower: number,
  pole: ReadVec3,
  out: TwoBoneResult,
): TwoBoneResult {
  let ax = target[0] - shoulder[0];
  let ay = target[1] - shoulder[1];
  let az = target[2] - shoulder[2];
  let distance = Math.hypot(ax, ay, az);
  // Keep a hair inside full extension so the elbow never snaps straight.
  const reach = (upper + lower) * 0.999;
  const minimum = Math.abs(upper - lower) * 1.001 + 1e-6;
  out.clamped = distance > reach || distance < minimum;
  if (distance < 1e-9) {
    // Degenerate: aim the arm straight down.
    ax = 0;
    ay = -1;
    az = 0;
    distance = 1;
  }
  const clampedDistance = Math.min(reach, Math.max(minimum, distance));
  ax /= distance;
  ay /= distance;
  az /= distance;

  // Remove the axis component from the pole to get the bend direction.
  const along = pole[0] * ax + pole[1] * ay + pole[2] * az;
  let px = pole[0] - ax * along;
  let py = pole[1] - ay * along;
  let pz = pole[2] - az * along;
  let poleLength = Math.hypot(px, py, pz);
  if (poleLength < 1e-9) {
    // The pole is parallel to the arm: fall back to any perpendicular.
    px = Math.abs(ay) < 0.9 ? 0 : 1;
    py = Math.abs(ay) < 0.9 ? 1 : 0;
    pz = 0;
    const fallbackAlong = px * ax + py * ay + pz * az;
    px -= ax * fallbackAlong;
    py -= ay * fallbackAlong;
    pz -= az * fallbackAlong;
    poleLength = Math.hypot(px, py, pz);
  }
  px /= poleLength;
  py /= poleLength;
  pz /= poleLength;

  // Law of cosines: distance from the shoulder to the elbow's foot point.
  const foot =
    (upper * upper - lower * lower + clampedDistance * clampedDistance) /
    (2 * clampedDistance);
  const height = Math.sqrt(Math.max(0, upper * upper - foot * foot));

  out.elbow[0] = shoulder[0] + ax * foot + px * height;
  out.elbow[1] = shoulder[1] + ay * foot + py * height;
  out.elbow[2] = shoulder[2] + az * foot + pz * height;
  out.wrist[0] = shoulder[0] + ax * clampedDistance;
  out.wrist[1] = shoulder[1] + ay * clampedDistance;
  out.wrist[2] = shoulder[2] + az * clampedDistance;
  return out;
}
