import { describe, expect, it } from "vitest";
import { RADII, PAD_CONTACT } from "@/components/three/scene/arms/hand-model";
import { FINGER_STRIDE } from "@/components/three/scene/arms/finger-ik";
import { restSpot, strikePoint } from "@/components/three/scene/arms/pose";
import { HAND_FRAMES, createRig, stepRig } from "@/components/three/scene/arms/rig";
import {
  KEYS,
  LEFT,
  PINKY,
  RIGHT,
  THUMB,
  type Finger,
  type Hand,
} from "@/components/three/scene/key-layout";
import { ARM, CHARACTER, KEYBOARD, WORK_X } from "@/components/three/scene/layout";
import { getTypingScript } from "@/components/three/scene/runtime";
import {
  createTypingState,
  sampleTyping,
  settledTime,
} from "@/components/three/scene/typing-sample";

const [ORIGIN_X, ORIGIN_Y, ORIGIN_Z] = KEYBOARD.origin;
const script = getTypingScript();
const HANDS: readonly Hand[] = [LEFT, RIGHT];
const FINGERS: readonly Finger[] = [0, 1, 2, 3, 4];

/** Solve a frozen frame: with no time step the rig is a pure function of time. */
function poseAt(time: number) {
  const state = sampleTyping(script, time, createTypingState());
  const rig = createRig();
  stepRig(rig, state, 0);
  return { state, rig };
}

function tipOf(joints: Float32Array, finger: Finger) {
  const at = finger * FINGER_STRIDE + 9;
  return [joints[at]! - ORIGIN_X, joints[at + 1]! - ORIGIN_Y, joints[at + 2]! - ORIGIN_Z] as const;
}

describe("arms: one clock for key, finger and screen", () => {
  it("puts the right fingertip on every key it strikes, pressed to the full travel", () => {
    const point: [number, number] = [0, 0];
    expect(script.strokes.length).toBeGreaterThan(500);
    for (const stroke of script.strokes) {
      const { rig } = poseAt(stroke.time);
      const key = KEYS[stroke.keyIndex]!;
      const pose = rig.poses[key.hand];
      const [x, y, z] = tipOf(pose.joints, key.finger);
      strikePoint(stroke.keyIndex, key.hand, key.finger, point);
      const label = `${key.id} at ${stroke.time.toFixed(2)} s`;
      expect(Math.hypot(x - point[0], z - point[1]), label).toBeLessThan(1e-4);
      // The pad sits on the cap, and the cap is at the bottom of its travel.
      const pad = KEYBOARD.keyTopY + RADII[key.finger]![3] * PAD_CONTACT;
      expect(y, label).toBeCloseTo(pad - KEYBOARD.keyTravel, 4);
      // Nothing had to stop short: neither arm nor any finger was out of reach.
      expect(rig.poses[LEFT].clamped, label).toBe(false);
      expect(rig.poses[RIGHT].clamped, label).toBe(false);
    }
  });

  it("holds shift with the little finger of the other hand", () => {
    const point: [number, number] = [0, 0];
    const shifted = script.strokes.filter((stroke) => stroke.shiftKeyIndex >= 0);
    expect(shifted.length).toBeGreaterThan(20);
    for (const stroke of shifted) {
      const { rig } = poseAt(stroke.time);
      const shift = KEYS[stroke.shiftKeyIndex]!;
      expect(shift.hand).not.toBe(KEYS[stroke.keyIndex]!.hand);
      const [x, y, z] = tipOf(rig.poses[shift.hand].joints, PINKY);
      strikePoint(stroke.shiftKeyIndex, shift.hand, PINKY, point);
      expect(Math.hypot(x - point[0], z - point[1])).toBeLessThan(1e-4);
      expect(y).toBeCloseTo(
        KEYBOARD.keyTopY + RADII[PINKY]![3] * PAD_CONTACT - KEYBOARD.keyTravel,
        4,
      );
    }
  });

  it("rests every finger on the home row and both thumbs on the space bar", () => {
    const { state, rig } = poseAt(settledTime(script));
    expect(state.resting).toBe(true);
    const space = KEYS.find((key) => key.id === "space")!;
    for (const hand of HANDS) {
      for (const finger of FINGERS) {
        const [x, y, z] = tipOf(rig.poses[hand].joints, finger);
        const [restX, restZ] = restSpot(hand, finger);
        expect(x).toBeCloseTo(restX, 4);
        expect(z).toBeCloseTo(restZ, 4);
        // Touching: the pad lies on an unpressed cap, neither above nor inside.
        expect(y).toBeCloseTo(KEYBOARD.keyTopY + RADII[finger]![3] * PAD_CONTACT, 4);
      }
      const [thumbX, , thumbZ] = tipOf(rig.poses[hand].joints, THUMB);
      expect(Math.abs(thumbX - space.x)).toBeLessThan(space.width / 2);
      expect(Math.abs(thumbZ - space.z)).toBeLessThan(space.depth / 2);
    }
  });

  it("keeps the joints above the caps, so no finger sinks into the board", () => {
    for (let i = 0; i < script.strokes.length; i += 3) {
      const { rig } = poseAt(script.strokes[i]!.time);
      for (const hand of HANDS) {
        const { joints } = rig.poses[hand];
        for (const finger of FINGERS) {
          for (let joint = 0; joint < 3; joint++) {
            const y = joints[finger * FINGER_STRIDE + joint * 3 + 1]! - ORIGIN_Y;
            expect(y - RADII[finger]![joint]!).toBeGreaterThan(KEYBOARD.keyTopY);
          }
        }
      }
    }
  });

  it("lets the elbows fall naturally: below the shoulders, a little out, behind the wrists", () => {
    for (const time of [settledTime(script), script.strokes[10]!.time, script.strokes[400]!.time]) {
      const { rig } = poseAt(time);
      for (const hand of HANDS) {
        const { elbow, wrist } = rig.poses[hand];
        const { shoulder } = HAND_FRAMES[hand];
        const side = hand === LEFT ? -1 : 1;
        expect(elbow[1]).toBeLessThan(shoulder[1] - 0.15);
        const outwards = (elbow[0] - shoulder[0]) * side;
        expect(outwards).toBeGreaterThan(0.02);
        expect(outwards).toBeLessThan(0.16);
        expect(elbow[2]).toBeGreaterThan(wrist[2]);
        // Bone lengths survive the solve.
        expect(Math.hypot(elbow[0] - shoulder[0], elbow[1] - shoulder[1], elbow[2] - shoulder[2])).toBeCloseTo(ARM.upper, 5);
        expect(Math.hypot(wrist[0] - elbow[0], wrist[1] - elbow[1], wrist[2] - elbow[2])).toBeCloseTo(ARM.forearm, 5);
        // Wrists hover over the near edge of the board, on their own side.
        expect(wrist[1] - ORIGIN_Y).toBeGreaterThan(KEYBOARD.keyTopY + 0.015);
        expect(wrist[1] - ORIGIN_Y).toBeLessThan(0.08);
        expect((wrist[0] - WORK_X) * side).toBeGreaterThan(0.03);
      }
    }
    expect(CHARACTER.shoulderLeft[0]).toBeLessThan(CHARACTER.shoulderRight[0]);
  });

  it("is a pure function of the typing time while the clock stands still", () => {
    const time = script.strokes[120]!.time + 0.031;
    const a = poseAt(time).rig.poses[RIGHT].joints;
    const b = poseAt(time).rig.poses[RIGHT].joints;
    expect(Array.from(a)).toEqual(Array.from(b));
  });
});
