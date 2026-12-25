/**
 * The skeleton of both arms, solved from the typing state.
 *
 * `stepRig` eases the wrists and fingertips towards the goals of pose.ts,
 * then solves everything in closed form: shoulder, elbow and wrist with the
 * shared two-bone solver, each finger with finger-ik.ts. The result is a
 * plain buffer of joint positions in world space that the renderer turns
 * into capsules. No three.js here, so it is unit-testable.
 */

import { createTwoBoneResult, solveTwoBone, type MutableVec3 } from "../ik";
import { FINGER_REST, LEFT, MIDDLE, RIGHT, THUMB, type Finger, type Hand } from "../key-layout";
import { ARM, CHARACTER, KEYBOARD, keyboardToWorld } from "../layout";
import { damp } from "../math";
import type { TypingState } from "../typing-script";
import { FINGER_STRIDE, solveFinger } from "./finger-ik";
import {
  BONES,
  FINGER_COUNT,
  HAND_PITCH,
  HAND_ROLL,
  HAND_YAW,
  KNUCKLES,
  MIDDLE_REACH,
  PAD_CONTACT,
  RADII,
  TIP_BEND,
  WRIST_HEIGHT,
  type Triple,
} from "./hand-model";
import { createFingerGoal, fingerGoal, handGoal } from "./pose";

/** Easing speeds in 1/s: a hand is heavier than a finger. */
const HAND_RATE = 16;
const FINGER_RATE = 42;

const HANDS = [LEFT, RIGHT] as const;
const [ORIGIN_X, ORIGIN_Y, ORIGIN_Z] = KEYBOARD.origin;

export type HandFrame = {
  /** Unit axes of the hand in world space. */
  radial: Triple;
  dorsal: Triple;
  forward: Triple;
  /** Knuckle of each finger relative to the wrist. */
  knuckles: readonly Triple[];
  /** Wrist position with the fingers on the home row. */
  restWrist: Triple;
  shoulder: Triple;
  /** Bend hints: the elbow, the four fingers, the thumb. */
  elbowPole: Triple;
  fingerPole: Triple;
  thumbPole: Triple;
};

const add = (a: Triple, b: Triple, scale: number): Triple => [
  a[0] + b[0] * scale,
  a[1] + b[1] * scale,
  a[2] + b[2] * scale,
];

function buildFrame(hand: Hand): HandFrame {
  // +1 for the right hand; its thumb points at -X, the left one's at +X.
  const side = hand === LEFT ? -1 : 1;
  const cosPitch = Math.cos(HAND_PITCH);
  const forward: Triple = [
    -side * Math.sin(HAND_YAW) * cosPitch,
    Math.sin(HAND_PITCH),
    -Math.cos(HAND_YAW) * cosPitch,
  ];
  const level: Triple = [-side * Math.cos(HAND_YAW), 0, Math.sin(HAND_YAW)];
  let up: Triple = [
    level[1] * forward[2] - level[2] * forward[1],
    level[2] * forward[0] - level[0] * forward[2],
    level[0] * forward[1] - level[1] * forward[0],
  ];
  if (up[1] < 0) up = [-up[0], -up[1], -up[2]];
  const cosRoll = Math.cos(HAND_ROLL);
  const sinRoll = Math.sin(HAND_ROLL);
  const radial = add([level[0] * cosRoll, level[1] * cosRoll, level[2] * cosRoll], up, sinRoll);
  const dorsal = add([up[0] * cosRoll, up[1] * cosRoll, up[2] * cosRoll], level, -sinRoll);

  const knuckles = KNUCKLES.map(([a, b, c]) =>
    add(add(add([0, 0, 0], radial, a), dorsal, b), forward, c),
  );
  const home = FINGER_REST[hand]![MIDDLE]!;
  const knuckle = knuckles[MIDDLE]!;
  const levelLength = Math.hypot(forward[0], forward[2]);
  const restWrist = keyboardToWorld(
    home[0] - knuckle[0] - (forward[0] / levelLength) * MIDDLE_REACH,
    KEYBOARD.keyTopY + WRIST_HEIGHT,
    home[1] - knuckle[2] - (forward[2] / levelLength) * MIDDLE_REACH,
  );
  return {
    radial,
    dorsal,
    forward,
    knuckles,
    restWrist,
    shoulder: hand === LEFT ? CHARACTER.shoulderLeft : CHARACTER.shoulderRight,
    // Elbows hang below the shoulders, a little out and a little back.
    elbowPole: [side * 0.75, -0.7, 0.4],
    fingerPole: add(dorsal, forward, 0.35),
    thumbPole: add(add(radial, dorsal, 0.35), forward, 0.1),
  };
}

export const HAND_FRAMES: readonly [HandFrame, HandFrame] = [
  buildFrame(LEFT),
  buildFrame(RIGHT),
];

export type HandPose = {
  elbow: MutableVec3;
  wrist: MutableVec3;
  /** Knuckle, two joints and tip of each finger: FINGER_STRIDE numbers each. */
  joints: Float32Array;
  /** True when the wrist or a fingertip could not reach its target. */
  clamped: boolean;
};

export type ArmRig = {
  /** Typing time the poses were solved for. */
  time: number;
  fresh: boolean;
  /** Wrist offsets from rest: goal and eased value, 3 numbers per hand. */
  goals: Float32Array;
  offsets: Float32Array;
  /** Eased fingertip x, lift and z in keyboard-local metres, per finger. */
  tips: Float32Array;
  poses: readonly [HandPose, HandPose];
};

const createPose = (): HandPose => ({
  elbow: [0, 0, 0],
  wrist: [0, 0, 0],
  joints: new Float32Array(FINGER_COUNT * FINGER_STRIDE),
  clamped: false,
});

export function createRig(): ArmRig {
  return {
    time: Number.NaN,
    fresh: true,
    goals: new Float32Array(6),
    offsets: new Float32Array(6),
    tips: new Float32Array(2 * FINGER_COUNT * 3),
    poses: [createPose(), createPose()],
  };
}

const arm = createTwoBoneResult();
const goal = createFingerGoal();
const wristTarget: MutableVec3 = [0, 0, 0];

function solveHand(rig: ArmRig, typing: TypingState, hand: Hand, delta: number, snap: boolean) {
  const frame = HAND_FRAMES[hand];
  const pose = rig.poses[hand];
  const { goals, offsets, tips } = rig;
  const base = hand * 3;

  handGoal(typing, hand, goals, base);
  for (let axis = 0; axis < 3; axis++) {
    const i = base + axis;
    offsets[i] = snap ? goals[i]! : damp(offsets[i]!, goals[i]!, HAND_RATE, delta);
    wristTarget[axis] = frame.restWrist[axis]! + offsets[i]!;
  }
  solveTwoBone(frame.shoulder, wristTarget, ARM.upper, ARM.forearm, frame.elbowPole, arm);
  pose.clamped = arm.clamped;
  for (let axis = 0; axis < 3; axis++) {
    pose.elbow[axis] = arm.elbow[axis]!;
    pose.wrist[axis] = arm.wrist[axis]!;
  }

  for (let finger = 0; finger < FINGER_COUNT; finger++) {
    fingerGoal(typing, hand, finger as Finger, offsets[base]!, offsets[base + 2]!, goal);
    const t = (hand * FINGER_COUNT + finger) * 3;
    tips[t] = snap ? goal.x : damp(tips[t]!, goal.x, FINGER_RATE, delta);
    tips[t + 1] = snap ? goal.lift : damp(tips[t + 1]!, goal.lift, FINGER_RATE, delta);
    tips[t + 2] = snap ? goal.z : damp(tips[t + 2]!, goal.z, FINGER_RATE, delta);

    const at = finger * FINGER_STRIDE;
    const knuckle = frame.knuckles[finger]!;
    pose.joints[at] = pose.wrist[0] + knuckle[0];
    pose.joints[at + 1] = pose.wrist[1] + knuckle[1];
    pose.joints[at + 2] = pose.wrist[2] + knuckle[2];
    const bones = BONES[finger]!;
    const pole = finger === THUMB ? frame.thumbPole : frame.fingerPole;
    // The press is not eased: the pad must stay on the cap it pushes.
    const padY =
      ORIGIN_Y +
      KEYBOARD.keyTopY +
      RADII[finger]![3] * PAD_CONTACT +
      tips[t + 1]! -
      goal.press * KEYBOARD.keyTravel;
    const clamped = solveFinger(
      pose.joints,
      at,
      ORIGIN_X + tips[t]!,
      padY,
      ORIGIN_Z + tips[t + 2]!,
      bones[0],
      bones[1],
      bones[2],
      TIP_BEND[finger]!,
      pole[0],
      pole[1],
      pole[2],
    );
    pose.clamped ||= clamped;
  }
}

/**
 * Advance both arms to `typing`. `delta` is the time the typing clock moved;
 * with 0 (paused, reduced motion, a jump of the clock) the pose snaps to its
 * goal, so a frozen frame is an exact function of the typing time. Returns
 * false when nothing moved and the renderer can keep its buffers.
 */
export function stepRig(rig: ArmRig, typing: TypingState, delta: number): boolean {
  const snap = rig.fresh || delta <= 0;
  if (snap && !rig.fresh && typing.time === rig.time) return false;
  rig.fresh = false;
  rig.time = typing.time;
  for (const hand of HANDS) solveHand(rig, typing, hand, delta, snap);
  return true;
}

export { RIGHT as RIGHT_HAND, LEFT as LEFT_HAND };
