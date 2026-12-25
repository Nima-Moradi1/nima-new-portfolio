/**
 * Camera, orbit limits, named views and test anchors of the hero studio.
 *
 * World positions come from layout.ts; this file only says from where the
 * room is looked at. Like layout.ts it imports no three.js.
 */

import {
  CHARACTER,
  FRAMES,
  KEYBOARD,
  LAMP,
  MONITOR,
  PROPS,
  RESUME,
  WORK_X,
  type Vec3,
} from "./layout";

export type CameraView = {
  readonly position: Vec3;
  readonly target: Vec3;
  /** Vertical field of view in degrees. */
  readonly fov: number;
};

export const CAMERA = {
  position: [-2.86, 1.98, -0.8] as Vec3,
  target: [-0.04, 0.96, 0.2] as Vec3,
  fov: 36,
  near: 0.1,
  far: 30,
} as const;

/**
 * Orbit limits in radians (three.js spherical angles around CAMERA.target).
 * The default azimuth is about -1.90. The range runs from the classic corner
 * view in front of him (his face, both walls; the screen is edge-on) to an
 * over-the-shoulder view (the screen nearly frontal), and stops before the
 * camera would leave the room.
 */
export const ORBIT = {
  minAzimuth: -2.4,
  maxAzimuth: -1.22,
  minPolar: 0.92,
  maxPolar: 1.42,
  /** One press of "Rotate left" or "Rotate right". */
  step: Math.PI / 8,
  rotateSpeed: 0.55,
} as const;

/**
 * The panel is square at every size, and so are the stills. The camera keeps
 * a fixed vertical field of view, so the composition never changes.
 */
export const REFERENCE_ASPECT = 1;

export type PresetName =
  | "default"
  | "wide"
  | "face"
  | "hands"
  | "keyboard"
  | "monitor"
  | "lamp"
  | "desk"
  | "back";

/**
 * Named views for close-ups. Only "default" is reachable by visitors; the
 * others exist for screenshots and tests through the development handle and
 * ignore the orbit limits.
 */
export const CAMERA_PRESETS: Readonly<Record<PresetName, CameraView>> = {
  default: {
    position: CAMERA.position,
    target: CAMERA.target,
    fov: CAMERA.fov,
  },
  // The whole corner: both walls, the window and the floor around the rug.
  wide: {
    position: [-3.95, 2.6, -1.4],
    target: [-0.2, 1.0, 0.2],
    fov: 40,
  },
  // His face, three-quarter, from just left of the screen.
  face: {
    position: [-0.72, 1.33, -0.08],
    target: [CHARACTER.headCenter[0], 1.25, CHARACTER.headCenter[2]],
    fov: 30,
  },
  // Hands and wrists in profile, from his left.
  hands: {
    position: [-0.74, 1.0, 0.08],
    target: [WORK_X + 0.01, 0.78, 0.22],
    fov: 28,
  },
  // Looking down at the keys from just in front of his chin.
  keyboard: {
    position: [WORK_X + 0.014, 1.34, 0.39],
    target: [WORK_X + 0.014, 0.74, 0.2],
    fov: 36,
  },
  // The screen head-on, along its normal.
  monitor: {
    position: [-1.05, 1.18, 0.76],
    target: MONITOR.screenCenter,
    fov: 34,
  },
  // The lamp from the far side of the desk; the screen's back is on the left.
  lamp: {
    position: [0.0, 1.55, -0.85],
    target: [0.5, 1.02, 0.3],
    fov: 32,
  },
  // The desk top and everything on it.
  desk: {
    position: [-1.25, 1.75, -0.55],
    target: [0.02, 0.8, 0.08],
    fov: 34,
  },
  // Over his left shoulder, from just inside the rear wall.
  back: {
    position: [-0.78, 1.5, 1.24],
    target: [MONITOR.screenCenter[0], 1.02, MONITOR.screenCenter[2]],
    fov: 40,
  },
};

/* ------------------------------------------------------------------ */
/* Anchors                                                            */
/* ------------------------------------------------------------------ */

export type AnchorName =
  | "lamp"
  | "resume"
  | "monitor"
  | "portrait"
  | "mug"
  | "keyboard"
  | "face";

/**
 * World-space points that tests can project to client coordinates to click
 * real objects. Each one lies on the visible surface of its object.
 */
export const ANCHORS: Readonly<Record<AnchorName, Vec3>> = {
  lamp: [
    LAMP.headPivot[0] - 0.03,
    LAMP.headPivot[1] - 0.03,
    LAMP.headPivot[2] + 0.01,
  ],
  resume: RESUME.position,
  monitor: MONITOR.screenCenter,
  portrait: [
    FRAMES.portrait.center[0] - 0.02,
    FRAMES.portrait.center[1],
    FRAMES.portrait.center[2],
  ],
  mug: [PROPS.mug[0], PROPS.mug[1] + 0.05, PROPS.mug[2]],
  keyboard: [
    KEYBOARD.origin[0],
    KEYBOARD.origin[1] + KEYBOARD.keyTopY,
    KEYBOARD.origin[2],
  ],
  face: [
    CHARACTER.headCenter[0] - 0.03,
    CHARACTER.headCenter[1],
    CHARACTER.headCenter[2] - CHARACTER.headRadius,
  ],
};

/* ------------------------------------------------------------------ */
/* Pure helpers                                                       */
/* ------------------------------------------------------------------ */

/** three.js azimuth (theta) and polar (phi) angles of a view. */
export function viewAngles(view: Pick<CameraView, "position" | "target">): {
  azimuth: number;
  polar: number;
  distance: number;
} {
  const dx = view.position[0] - view.target[0];
  const dy = view.position[1] - view.target[1];
  const dz = view.position[2] - view.target[2];
  const distance = Math.hypot(dx, dy, dz);
  return {
    azimuth: Math.atan2(dx, dz),
    polar: Math.acos(Math.min(1, Math.max(-1, dy / distance))),
    distance,
  };
}

/**
 * Clamp a requested azimuth to the orbit limits. The rotate buttons use this
 * so a step never overshoots into a view of blank backs.
 */
export function clampAzimuth(azimuth: number): number {
  return Math.min(ORBIT.maxAzimuth, Math.max(ORBIT.minAzimuth, azimuth));
}
