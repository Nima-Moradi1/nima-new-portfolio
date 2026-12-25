/**
 * Proportions of the hand and where it sits over the keyboard.
 *
 * Hand-local axes: `a` points at the thumb side (radial), `b` out of the
 * back of the hand (dorsal), `c` from the wrist to the fingertips. Fingers
 * are indexed like `Finger` in key-layout.ts: thumb, index, middle, ring,
 * little.
 */

import { ARM } from "../layout";

export type Triple = readonly [number, number, number];

export const FINGER_COUNT = 5;

/**
 * Typing posture of the whole hand, in radians: turned in towards the
 * body's centre line, rising from the wrist to the knuckles, and rolled so
 * the thumb side sits a little higher than the little finger.
 */
export const HAND_YAW = 0.32;
export const HAND_PITCH = 0.16;
export const HAND_ROLL = 0.14;

/** Wrist centre above the key tops: it hovers, it does not rest. */
export const WRIST_HEIGHT = 0.03;
/**
 * Level distance from the middle knuckle to its fingertip on the home row.
 * It sets the curl of the whole hand: shorter and the fingers claw, longer
 * and the index and the little finger have no reach left for other rows.
 */
export const MIDDLE_REACH = 0.042;

/**
 * Where each finger starts: the knuckle for the four fingers, the saddle
 * joint next to the wrist for the thumb.
 */
export const KNUCKLES: readonly Triple[] = [
  [0.024, -0.01, 0.02],
  [0.027, 0, 0.094],
  [0.0085, 0.002, ARM.palm],
  [-0.0095, 0, 0.09],
  [-0.027, -0.004, 0.08],
];

const [indexLength, middleLength, ringLength, littleLength] = ARM.fingers as [
  number,
  number,
  number,
  number,
];
const phalanges = (length: number): Triple => [
  length * 0.47,
  length * 0.29,
  length * 0.24,
];

/** Bone lengths per finger; the thumb's first bone is its metacarpal. */
export const BONES: readonly Triple[] = [
  [0.044, ARM.thumb * 0.54, ARM.thumb * 0.46],
  phalanges(indexLength),
  phalanges(middleLength),
  phalanges(ringLength),
  phalanges(littleLength),
];

/** Radius at the base, the two joints and the tip of each finger. */
export const RADII: readonly (readonly [number, number, number, number])[] = [
  [0.0128, 0.0106, 0.0093, 0.0079],
  [0.0088, 0.008, 0.0072, 0.0063],
  [0.009, 0.0082, 0.0074, 0.0065],
  [0.0085, 0.0077, 0.007, 0.0061],
  [0.0076, 0.0069, 0.0062, 0.0054],
];

/** Fixed bend of the last joint; the solver bends the other two. */
export const TIP_BEND: readonly number[] = [0.3, 0.55, 0.6, 0.6, 0.5];

/**
 * Height of a fingertip's centre over the surface it touches, as a share of
 * its radius: a little under 1, the way a soft finger pad flattens.
 */
export const PAD_CONTACT = 0.9;

/** Radii of the limbs at the joints. */
export const WRIST_RADIUS = 0.0265;
export const ELBOW_RADIUS = 0.038;
export const SHOULDER_RADIUS = 0.045;
/** Wrists and forearms are wider than they are thick. */
export const FOREARM_FLATNESS = 0.7;
