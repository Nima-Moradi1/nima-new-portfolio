"use client";

/**
 * PLACEHOLDER: both arms (upper arms, forearms, hands, five fingers of three
 * phalanges each). Replace the geometry and the motion; keep the export
 * name, the props type and the anchors from layout.ts (CHARACTER shoulders,
 * ARM bone lengths) and key-layout.ts (KEYS, FINGER_REST).
 *
 * What this placeholder already proves: the arms read the shared typing
 * state in `useFrame` and never own a clock. Each frame `runtime.typing`
 * says which key is `rising` (about to be struck), which is `down` (just
 * struck) and with which hand and finger, plus a 0..1 envelope for each.
 * Here the whole hand block dips with the envelope; the real module moves
 * one fingertip onto that exact key and eases the hand towards its column.
 */

import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Mesh } from "three";
import { boxPart, mergeParts, tubePart } from "../geometry";
import { createTwoBoneResult, solveTwoBone } from "../ik";
import { FINGER_REST, INDEX, LEFT, PINKY, RIGHT, type Hand } from "../key-layout";
import { ARM, CHARACTER, KEYBOARD, keyboardToWorld, type Vec3 } from "../layout";
import { useStudio } from "../studio-context";
import { useDisposable } from "../use-disposable";

export type ArmsProps = Record<string, never>;

const HAND_SIZE: Vec3 = [0.085, 0.026, 0.11];
const PRESS_DIP = 0.007;

/** Wrist position that lets the fingers of `hand` rest on the home row. */
function restingWrist(hand: Hand): Vec3 {
  const rest = FINGER_REST[hand]!;
  const x = (rest[INDEX]![0] + rest[PINKY]![0]) / 2;
  const z = rest[INDEX]![1] + ARM.palm;
  return keyboardToWorld(x, KEYBOARD.keyTopY + 0.032, z);
}

function buildArms() {
  const solved = createTwoBoneResult();
  const parts = [];
  for (const hand of [LEFT, RIGHT] as const) {
    const shoulder = hand === LEFT ? CHARACTER.shoulderLeft : CHARACTER.shoulderRight;
    const outwards = hand === LEFT ? -1 : 1;
    solveTwoBone(shoulder, restingWrist(hand), ARM.upper, ARM.forearm, [outwards, -0.9, 0.5], solved);
    parts.push(
      tubePart(shoulder, solved.elbow, 0.045, 10),
      tubePart(solved.elbow, solved.wrist, 0.036, 10),
    );
  }
  return mergeParts(parts);
}

export function Arms() {
  const { materials, runtime } = useStudio();
  const arms = useDisposable(buildArms);
  const hand = useDisposable(() => boxPart(HAND_SIZE, [0, 0, -HAND_SIZE[2] / 2]));
  const left = useRef<Mesh>(null);
  const right = useRef<Mesh>(null);
  const leftWrist = restingWrist(LEFT);
  const rightWrist = restingWrist(RIGHT);

  useFrame(() => {
    let leftDip = 0;
    let rightDip = 0;
    for (const press of runtime.typing.presses) {
      if (press.keyIndex < 0) continue;
      if (press.hand === LEFT) leftDip = Math.max(leftDip, press.envelope);
      else rightDip = Math.max(rightDip, press.envelope);
    }
    if (left.current) left.current.position.y = leftWrist[1] - leftDip * PRESS_DIP;
    if (right.current) right.current.position.y = rightWrist[1] - rightDip * PRESS_DIP;
  });

  return (
    <group name="arms-placeholder">
      <mesh geometry={arms} material={materials.placeholder} castShadow />
      <mesh ref={left} geometry={hand} material={materials.placeholder} position={leftWrist} castShadow />
      <mesh ref={right} geometry={hand} material={materials.placeholder} position={rightWrist} castShadow />
    </group>
  );
}
