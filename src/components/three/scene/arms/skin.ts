/**
 * Turns a solved hand pose into capsule instances: three bones per finger,
 * the palm, the nails, the forearm and the upper arm. The layout below is
 * the only place that knows which instance is which.
 */

import { Color, type InstancedMesh } from "three";
import { INDEX, THUMB, type Hand } from "../key-layout";
import { writeCapsule } from "./capsules";
import { FINGER_STRIDE } from "./finger-ik";
import {
  BONES,
  ELBOW_RADIUS,
  FINGER_COUNT,
  FOREARM_FLATNESS,
  KNUCKLES,
  RADII,
  SHOULDER_RADIUS,
  WRIST_RADIUS,
} from "./hand-model";
import { HAND_FRAMES, type HandPose } from "./rig";

/** Instance offsets inside one hand. */
const PHALANX = 0;
const METACARPAL = FINGER_COUNT * 3;
const PALM = METACARPAL + 4;
const THENAR = PALM + 1;
const NAIL = THENAR + 1;
const FOREARM = NAIL + FINGER_COUNT;
const UPPER_ARM = FOREARM + 1;
export const INSTANCES_PER_HAND = UPPER_ARM + 1;
export const SKIN_INSTANCES = INSTANCES_PER_HAND * 2;

/** The bones of the palm start in a narrow row at the wrist. */
const PALM_ROOT_SPREAD = 0.5;
const PALM_ROOT_RADIUS = 0.0122;
/** The ball of the thumb ends this far from the index knuckle towards the thumb. */
const THENAR_TO_THUMB = 0.8;
const NAIL_WIDTH = 0.74;
const NAIL_THICKNESS = 0.3;
/** How far a nail sits from the bone's axis, as a share of its radius. */
const NAIL_SEAT = 0.84;

/**
 * Tints multiplied into the skin colour: fingertips are a little flushed,
 * nails paler and cooler. Values above 1 are fine for instance colours.
 */
const TINT_SKIN = new Color(1, 1, 1);
const TINT_TIP = new Color(1.05, 0.96, 0.95);
const TINT_NAIL = new Color(1.24, 1.13, 1.1);

export function tintSkin(mesh: InstancedMesh): void {
  for (let hand = 0; hand < 2; hand++) {
    const base = hand * INSTANCES_PER_HAND;
    for (let i = 0; i < INSTANCES_PER_HAND; i++) {
      const isTip = i < METACARPAL && i % 3 === 2;
      const isNail = i >= NAIL && i < FOREARM;
      mesh.setColorAt(base + i, isNail ? TINT_NAIL : isTip ? TINT_TIP : TINT_SKIN);
    }
  }
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
}

function writeNail(
  mesh: InstancedMesh,
  shape: Float32Array,
  index: number,
  joints: Float32Array,
  at: number,
  finger: number,
  up: readonly [number, number, number],
) {
  const jx = joints[at + 6]!;
  const jy = joints[at + 7]!;
  const jz = joints[at + 8]!;
  const length = BONES[finger]![2];
  const tx = (joints[at + 9]! - jx) / length;
  const ty = (joints[at + 10]! - jy) / length;
  const tz = (joints[at + 11]! - jz) / length;
  // The nail faces away from the pad: `up` without its part along the bone.
  const along = up[0] * tx + up[1] * ty + up[2] * tz;
  let nx = up[0] - tx * along;
  let ny = up[1] - ty * along;
  let nz = up[2] - tz * along;
  const normal = Math.hypot(nx, ny, nz) || 1;
  nx /= normal;
  ny /= normal;
  nz /= normal;
  const radii = RADII[finger]!;
  const radius = radii[3] * NAIL_WIDTH;
  const seat = radii[3] * NAIL_SEAT;
  const from = length * 0.4;
  const to = length * 0.95;
  writeCapsule(
    mesh,
    shape,
    index,
    jx + tx * from + nx * seat,
    jy + ty * from + ny * seat,
    jz + tz * from + nz * seat,
    jx + tx * to + nx * seat,
    jy + ty * to + ny * seat,
    jz + tz * to + nz * seat,
    radius,
    radius * 0.92,
    // Width axis: across the finger, at right angles to bone and nail normal.
    ty * nz - tz * ny,
    tz * nx - tx * nz,
    tx * ny - ty * nx,
    1,
    NAIL_THICKNESS,
  );
}

/** Write every instance of one arm from its solved pose. */
export function writeHandSkin(
  mesh: InstancedMesh,
  shape: Float32Array,
  hand: Hand,
  pose: HandPose,
): void {
  const frame = HAND_FRAMES[hand];
  const { radial, dorsal, forward, shoulder } = frame;
  const { joints, wrist, elbow } = pose;
  const base = hand * INSTANCES_PER_HAND;
  const [wx, wy, wz] = wrist;

  for (let finger = 0; finger < FINGER_COUNT; finger++) {
    const at = finger * FINGER_STRIDE;
    const radii = RADII[finger]!;
    for (let bone = 0; bone < 3; bone++) {
      const j = at + bone * 3;
      writeCapsule(
        mesh,
        shape,
        base + PHALANX + finger * 3 + bone,
        joints[j]!,
        joints[j + 1]!,
        joints[j + 2]!,
        joints[j + 3]!,
        joints[j + 4]!,
        joints[j + 5]!,
        radii[bone]!,
        radii[bone + 1]!,
        radial[0],
        radial[1],
        radial[2],
      );
    }
    writeNail(
      mesh,
      shape,
      base + NAIL + finger,
      joints,
      at,
      finger,
      finger === THUMB ? frame.thumbPole : frame.fingerPole,
    );
    if (finger === THUMB) continue;
    // Palm bone: from the wrist end of the palm to this finger's knuckle.
    const spread = KNUCKLES[finger]![0] * PALM_ROOT_SPREAD;
    writeCapsule(
      mesh,
      shape,
      base + METACARPAL + finger - 1,
      wx + radial[0] * spread - dorsal[0] * 0.002 + forward[0] * 0.012,
      wy + radial[1] * spread - dorsal[1] * 0.002 + forward[1] * 0.012,
      wz + radial[2] * spread - dorsal[2] * 0.002 + forward[2] * 0.012,
      joints[at]!,
      joints[at + 1]!,
      joints[at + 2]!,
      PALM_ROOT_RADIUS,
      radii[0] + 0.0012,
      radial[0],
      radial[1],
      radial[2],
      1,
      0.92,
    );
  }

  // A flat slab fills the gaps between the palm bones.
  writeCapsule(
    mesh,
    shape,
    base + PALM,
    wx + forward[0] * 0.02 - dorsal[0] * 0.003,
    wy + forward[1] * 0.02 - dorsal[1] * 0.003,
    wz + forward[2] * 0.02 - dorsal[2] * 0.003,
    wx + forward[0] * 0.064 - dorsal[0] * 0.002,
    wy + forward[1] * 0.064 - dorsal[1] * 0.002,
    wz + forward[2] * 0.064 - dorsal[2] * 0.002,
    0.0255,
    0.031,
    radial[0],
    radial[1],
    radial[2],
    1,
    0.36,
  );
  // The ball of the thumb: without it the thumb is a sixth finger growing
  // out of the wrist, with a gap where the web of the hand should be.
  const thumbAt = THUMB * FINGER_STRIDE;
  const indexAt = INDEX * FINGER_STRIDE;
  writeCapsule(
    mesh,
    shape,
    base + THENAR,
    wx + radial[0] * 0.011 + forward[0] * 0.014 - dorsal[0] * 0.005,
    wy + radial[1] * 0.011 + forward[1] * 0.014 - dorsal[1] * 0.005,
    wz + radial[2] * 0.011 + forward[2] * 0.014 - dorsal[2] * 0.005,
    joints[thumbAt + 3]! * THENAR_TO_THUMB + joints[indexAt]! * (1 - THENAR_TO_THUMB),
    joints[thumbAt + 4]! * THENAR_TO_THUMB + joints[indexAt + 1]! * (1 - THENAR_TO_THUMB),
    joints[thumbAt + 5]! * THENAR_TO_THUMB + joints[indexAt + 2]! * (1 - THENAR_TO_THUMB),
    0.0138,
    0.0112,
    radial[0],
    radial[1],
    radial[2],
    1,
    0.7,
  );
  writeCapsule(
    mesh,
    shape,
    base + FOREARM,
    wx,
    wy,
    wz,
    elbow[0],
    elbow[1],
    elbow[2],
    WRIST_RADIUS,
    ELBOW_RADIUS,
    radial[0],
    radial[1],
    radial[2],
    1,
    FOREARM_FLATNESS,
  );
  writeCapsule(
    mesh,
    shape,
    base + UPPER_ARM,
    elbow[0],
    elbow[1],
    elbow[2],
    shoulder[0],
    shoulder[1],
    shoulder[2],
    ELBOW_RADIUS * 0.98,
    SHOULDER_RADIUS,
    1,
    0,
    0,
  );
}
