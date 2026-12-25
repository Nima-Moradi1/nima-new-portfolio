/**
 * The small movements that make the seated figure look alive: breathing,
 * a slow sway of the head, blinks, a look down at the keys while he fixes a
 * typo, and now and then a glance at the visitor.
 *
 * Pure and allocation-free. Everything is a function of the ambient clock
 * (`runtime.elapsed`, which only advances while the scene runs), so a
 * paused scene holds its pose and the same time always gives the same pose.
 * Angles are offsets from the rest pose in layout.ts: yaw positive towards
 * his left (the camera side), pitch positive upwards.
 */

import { CHARACTER } from "../layout";
import { clamp, damp, lerp, smoothstep } from "../math";

/** Where the eyes rest: on the screen, to the right of where the head faces. */
export const EYE_REST = { yaw: -0.17, pitch: -0.08 } as const;
/** An eye turns this far at most; beyond it the head has to follow. */
export const EYE_LIMIT = { yaw: 0.42, up: 0.26, down: 0.34 } as const;

const BREATH_SECONDS = 4.4;
const BLINK_SLOT = 3.9;
const BLINK_CLOSE = 0.07;
const BLINK_SECONDS = 0.21;
const GLANCE_PERIOD = 11;
const GLANCE_WINDOW = [6.4, 8.5] as const;

export type HeadPose = {
  yaw: number;
  pitch: number;
  roll: number;
  eyeYaw: number;
  eyePitch: number;
  /** 0 open, 1 closed. */
  blink: number;
  /** -1 breathed out, 1 breathed in. */
  breath: number;
};

export type MotionState = {
  /** Eased 0..1 weights. */
  lookDown: number;
  calm: number;
  glance: number;
  readonly pose: HeadPose;
};

export type MotionFrame = {
  /** Ambient time in seconds. */
  elapsed: number;
  /** Seconds since the previous frame; 0 while paused. */
  delta: number;
  /** A typo is on screen and being corrected. */
  fixingTypo: boolean;
  /** The hands rest between snippets. */
  resting: boolean;
  /** Direction of the visitor's eye, relative to the head's rest pose. */
  viewerYaw: number;
  viewerPitch: number;
  /** Pointer over the panel in NDC, and whether it is there at all. */
  pointerX: number;
  pointerY: number;
  pointerInside: boolean;
  /** Reduced motion: hold the rest pose. */
  still: boolean;
};

export function createMotionState(): MotionState {
  return {
    lookDown: 0,
    calm: 0,
    glance: 0,
    pose: {
      yaw: 0,
      pitch: 0,
      roll: 0,
      eyeYaw: EYE_REST.yaw,
      eyePitch: EYE_REST.pitch,
      blink: 0,
      breath: 0,
    },
  };
}

/** Deterministic 0..1 value per integer, for jittering the blink rhythm. */
function scatter(index: number): number {
  const value = Math.sin(index * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
}

/**
 * Lid closure at a time: one blink per slot at a jittered moment, closing
 * fast and opening a little slower. Never within the first second, so a
 * freshly opened scene (and every still) has open eyes.
 */
export function blinkAt(elapsed: number): number {
  const slot = Math.floor(elapsed / BLINK_SLOT);
  const start = slot * BLINK_SLOT + 1.2 + 2.2 * scatter(slot);
  const since = elapsed - start;
  if (since <= 0 || since >= BLINK_SECONDS) return 0;
  if (since < BLINK_CLOSE) return smoothstep(0, BLINK_CLOSE, since);
  return 1 - smoothstep(BLINK_CLOSE, BLINK_SECONDS, since);
}

/** 1 while he should be looking at the visitor, otherwise 0. */
export function glanceAt(elapsed: number): number {
  const phase = elapsed % GLANCE_PERIOD;
  return phase >= GLANCE_WINDOW[0] && phase < GLANCE_WINDOW[1] ? 1 : 0;
}

export type ViewerAngles = { yaw: number; pitch: number };

/**
 * Direction from the head to a world point (the camera), as yaw and pitch
 * relative to the head's rest pose. Writes into `out`.
 */
export function viewerAngles(
  x: number,
  y: number,
  z: number,
  out: ViewerAngles,
): ViewerAngles {
  const dx = x - CHARACTER.headCenter[0];
  const dy = y - CHARACTER.headCenter[1];
  const dz = z - CHARACTER.headCenter[2];
  // He faces -z; a positive yaw turns towards -x.
  out.yaw = Math.atan2(-dx, -dz) - CHARACTER.restHeadYaw;
  out.pitch = Math.atan2(dy, Math.hypot(dx, dz)) - CHARACTER.restHeadPitch;
  return out;
}

/** Advance the eased weights and write this frame's pose into the state. */
export function stepMotion(state: MotionState, frame: MotionFrame): HeadPose {
  const pose = state.pose;
  if (frame.still) {
    state.lookDown = 0;
    state.calm = 0;
    state.glance = 0;
    pose.yaw = 0;
    pose.pitch = 0;
    pose.roll = 0;
    pose.eyeYaw = EYE_REST.yaw;
    pose.eyePitch = EYE_REST.pitch;
    pose.blink = 0;
    pose.breath = 0;
    return pose;
  }

  const time = frame.elapsed;
  const wantsGlance = frame.fixingTypo ? 0 : glanceAt(time);
  state.lookDown = damp(state.lookDown, frame.fixingTypo ? 1 : 0, 9, frame.delta);
  state.calm = damp(state.calm, frame.resting ? 1 : 0, 3, frame.delta);
  state.glance = damp(state.glance, wantsGlance, 7, frame.delta);

  const sway = 1 - 0.5 * state.calm;
  const glance = state.glance;
  const breath = Math.sin((time * Math.PI * 2) / BREATH_SECONDS);
  // The head follows a glance only part of the way; the eyes do the rest.
  const turn = clamp(frame.viewerYaw, -0.6, 0.6);
  const rise = clamp(frame.viewerPitch, -0.3, 0.4);

  pose.breath = breath;
  pose.yaw =
    sway * (0.022 * Math.sin(time * 0.31 + 1.3) + 0.012 * Math.sin(time * 0.83)) +
    glance * turn * 0.3;
  pose.pitch =
    sway * 0.012 * Math.sin(time * 0.47 + 0.4) +
    0.004 * breath -
    0.13 * state.lookDown +
    glance * rise * 0.3;
  pose.roll = sway * 0.012 * Math.sin(time * 0.23 + 2.1);

  const pointerX = frame.pointerInside ? frame.pointerX : 0;
  const pointerY = frame.pointerInside ? frame.pointerY : 0;
  pose.eyeYaw = lerp(
    EYE_REST.yaw,
    clamp(frame.viewerYaw * 0.7 + 0.1 * pointerX, -EYE_LIMIT.yaw, EYE_LIMIT.yaw),
    glance,
  );
  pose.eyePitch = lerp(
    EYE_REST.pitch - 0.2 * state.lookDown,
    clamp(frame.viewerPitch * 0.7 + 0.08 * pointerY, -EYE_LIMIT.down, EYE_LIMIT.up),
    glance,
  );
  // Looking down lowers the upper lids; a blink closes them.
  pose.blink = Math.max(blinkAt(time), 0.4 * state.lookDown);
  return pose;
}
