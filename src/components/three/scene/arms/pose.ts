/**
 * Where the hands and fingertips want to be for a sampled typing state.
 *
 * Pure functions of `TypingState`: the finger named by a key press travels
 * to that key in the gap between two strikes, lands on it when the attack
 * starts and then follows the key's own press, so finger and cap move as
 * one. The hand drifts towards the key's column; idle fingers ride along
 * and hover. Everything is in keyboard-local metres.
 */

import {
  FINGER_REST,
  KEYS,
  PINKY,
  THUMB,
  type Finger,
  type Hand,
} from "../key-layout";
import { SHIFT_REACH, SHIFT_SLOT, slotPress } from "../keyboard-press";
import { clamp, clamp01, lerp, smoothstep } from "../math";
import {
  ATTACK_SECONDS,
  RELEASE_SECONDS,
  type KeyPress,
  type TypingState,
} from "../typing-script";

/** Share of a key's offset from home that the whole hand travels. */
const FOLLOW_X = 0.55;
const FOLLOW_Z = 0.7;
/** The hand starts to move this long before a strike and lingers after it. */
const HAND_LEAD = 0.28;
const HAND_HOLD = 0.1;
const HAND_RETURN = 0.3;
/** The wrist rises a little on a long reach and gives on every press. */
const REACH_LIFT = 0.14;
const PRESS_DIP = 0.0012;

/** Longest a fingertip takes to fly to its key, and to come back. */
const FINGER_TRAVEL = 0.14;
const FINGER_RETURN = 0.16;
/** Peak height of a fingertip over the caps while it travels. */
const STRIKE_LIFT = 0.0075;
const RETURN_LIFT = 0.003;
const SHIFT_LIFT = 0.004;
/** Idle fingers follow the hand by this share and hover while displaced. */
const CARRY = 0.85;
const HOVER_GAIN = 0.32;
const HOVER_MAX = 0.007;
/** Neighbours of a pressing finger lift a touch: tendons are shared. */
const SYMPATHY = 0.0016;
/** A finger hits a wide key this far in from the edge nearest to it. */
const EDGE_INSET = 0.008;

export type FingerGoal = {
  x: number;
  z: number;
  /** Height of the pad above the cap under it; 0 = touching. */
  lift: number;
  /** 0..1 press of the key under the pad. */
  press: number;
};

export function createFingerGoal(): FingerGoal {
  return { x: 0, z: 0, lift: 0, press: 0 };
}

const point: [number, number] = [0, 0];

/**
 * The spot on a key that a finger hits: its centre for a 1u key, the part
 * nearest to the finger's home column for a wide one (nobody reaches for
 * the middle of Enter, and each thumb presses the space bar under itself).
 */
export function strikePoint(
  keyIndex: number,
  hand: Hand,
  finger: Finger,
  out: [number, number],
): [number, number] {
  const key = KEYS[keyIndex]!;
  const rest = FINGER_REST[hand]![finger]!;
  const slack = Math.max(0, key.width / 2 - EDGE_INSET);
  out[0] = clamp(rest[0], key.x - slack, key.x + slack);
  out[1] = finger === THUMB ? rest[1] : key.z;
  return out;
}

/** 0..1: how far the finger of the next strike has travelled to its key. */
function approach(state: TypingState, travel: number): number {
  const window =
    1 - smoothstep(ATTACK_SECONDS, ATTACK_SECONDS + travel, state.secondsToNext);
  const since = state.secondsSinceLast;
  if (!Number.isFinite(since)) return window;
  // The slot changes hands at the previous strike: start from zero there,
  // so a finger never jumps part of the way when it is given its next key.
  const gap = since + state.secondsToNext - ATTACK_SECONDS;
  const progress = gap <= 1e-4 ? 1 : smoothstep(0, 1, clamp01(since / gap));
  return Math.min(window, progress);
}

const bump = (weight: number) => 4 * weight * (1 - weight);

function isHeldBy(press: KeyPress, hand: Hand): boolean {
  return press.keyIndex >= 0 && press.hand === hand;
}

/**
 * Offset of the wrist from its resting place (x, y, z): towards the column
 * and the row of the keys this hand has just struck and is about to strike.
 */
export function handGoal(state: TypingState, hand: Hand, out: Float32Array, at: number): void {
  const { down, rising, shift } = state;
  let x = 0;
  let z = 0;
  let press = 0;
  if (isHeldBy(down, hand)) {
    const weight =
      1 - smoothstep(HAND_HOLD, HAND_HOLD + HAND_RETURN, state.secondsSinceLast);
    const rest = FINGER_REST[hand]![down.finger]!;
    strikePoint(down.keyIndex, hand, down.finger, point);
    x = (point[0] - rest[0]) * weight;
    z = (point[1] - rest[1]) * weight;
    press = down.envelope;
  }
  if (isHeldBy(rising, hand)) {
    const weight = 1 - smoothstep(0.03, 0.03 + HAND_LEAD, state.secondsToNext);
    const rest = FINGER_REST[hand]![rising.finger]!;
    strikePoint(rising.keyIndex, hand, rising.finger, point);
    x = lerp(x, point[0] - rest[0], weight);
    z = lerp(z, point[1] - rest[1], weight);
    press = Math.max(press, rising.envelope);
  }
  if (isHeldBy(shift, hand)) {
    const weight = smoothstep(0, SHIFT_REACH, shift.envelope);
    const rest = FINGER_REST[hand]![PINKY]!;
    strikePoint(shift.keyIndex, hand, PINKY, point);
    x = lerp(x, point[0] - rest[0], weight);
    z = lerp(z, point[1] - rest[1], weight);
  }
  out[at] = x * FOLLOW_X;
  out[at + 1] = Math.hypot(x, z) * REACH_LIFT - press * PRESS_DIP;
  out[at + 2] = z * FOLLOW_Z;
}

/**
 * Target of one fingertip. `carryX` and `carryZ` are the wrist's current
 * offset, which idle fingers follow so the hand moves as a whole.
 */
export function fingerGoal(
  state: TypingState,
  hand: Hand,
  finger: Finger,
  carryX: number,
  carryZ: number,
  out: FingerGoal,
): FingerGoal {
  const { down, rising, shift } = state;
  const rest = FINGER_REST[hand]![finger]!;
  let x = rest[0] + carryX * CARRY;
  let z = rest[1] + carryZ * CARRY;
  let lift = Math.min(HOVER_MAX, Math.hypot(carryX, carryZ) * HOVER_GAIN);
  let press = 0;
  let neighbour = 0;

  if (isHeldBy(down, hand)) {
    if (down.finger === finger) {
      const weight =
        1 -
        smoothstep(
          RELEASE_SECONDS,
          RELEASE_SECONDS + FINGER_RETURN,
          state.secondsSinceLast,
        );
      strikePoint(down.keyIndex, hand, finger, point);
      x = lerp(x, point[0], weight);
      z = lerp(z, point[1], weight);
      lift = lerp(lift, 0, weight) + bump(weight) * RETURN_LIFT;
      press = down.envelope;
    } else {
      neighbour = down.envelope / Math.abs(finger - down.finger);
    }
  }
  if (isHeldBy(rising, hand)) {
    if (rising.finger === finger) {
      const weight = approach(state, FINGER_TRAVEL);
      strikePoint(rising.keyIndex, hand, finger, point);
      x = lerp(x, point[0], weight);
      z = lerp(z, point[1], weight);
      lift = lerp(lift, 0, weight) + bump(weight) * STRIKE_LIFT;
      // Leaving the last key for another one: let go of it on the way.
      const carried = rising.keyIndex === down.keyIndex ? press : press * (1 - weight);
      press = Math.max(carried, rising.envelope);
    } else {
      neighbour = Math.max(
        neighbour,
        rising.envelope / Math.abs(finger - rising.finger),
      );
    }
  }
  if (isHeldBy(shift, hand) && finger === PINKY) {
    const weight = smoothstep(0, SHIFT_REACH, shift.envelope);
    strikePoint(shift.keyIndex, hand, finger, point);
    x = lerp(x, point[0], weight);
    z = lerp(z, point[1], weight);
    lift = lerp(lift, 0, weight) + bump(weight) * SHIFT_LIFT;
    press = Math.max(press, slotPress(state, SHIFT_SLOT));
  }

  out.x = x;
  out.z = z;
  out.lift = lift + neighbour * SYMPATHY;
  out.press = press;
  return out;
}
