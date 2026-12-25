/**
 * The single source of truth for world space in the hero studio.
 *
 * Conventions (every scene module relies on them):
 * - Units are metres, Y is up, the floor is y = 0.
 * - The origin is the floor point under the centre of the desk top.
 * - The character sits at +Z and faces -Z (towards the monitor). His right
 *   hand is at +X, his left hand at -X.
 * - "Side wall" is the wall on his right (plane x = ROOM.sideWallX, facing
 *   -X); it carries the window and is the backdrop of the default view.
 *   "Rear wall" is the wall behind his chair (plane z = ROOM.rearWallZ,
 *   facing -Z). They meet in the corner behind his right shoulder.
 * - The default camera stands at his left, a little in front of him (-X,
 *   -Z), and looks towards the side wall: image-left is -Z (the monitor),
 *   image-right is +Z (the chair and the corner). The left end of the desk
 *   (-X) is the foreground.
 * - Every `yaw` is the three.js `rotation.y` to apply, in radians. A positive
 *   yaw turns an object that faces -Z (the character) towards -X, the camera
 *   side; an object that faces +Z (the screen, the résumé sheet) needs a
 *   negative yaw to turn towards the camera side.
 * - Where a pose has both a yaw and a tilt, apply the yaw on an outer group
 *   and the tilt (`rotation.x`) on an inner group.
 *
 * Nothing in this file imports three.js: positions are plain tuples so the
 * module stays unit-testable and cheap to import from pure code.
 */

export type Vec3 = readonly [x: number, y: number, z: number];
export type Size2 = readonly [width: number, height: number];

/** Vertical centre line shared by the character, keyboard and monitor. */
export const WORK_X = -0.1;

export const ROOM = {
  floorY: 0,
  wallHeight: 2.7,
  /** Plane x = sideWallX, inner face looks towards -X. */
  sideWallX: 0.86,
  /** Plane z = rearWallZ, inner face looks towards -Z. */
  rearWallZ: 1.35,
  /** Open ends of the modelled floor and walls (the camera stays inside). */
  minX: -4.2,
  minZ: -3.6,
  skirtingHeight: 0.085,
  skirtingDepth: 0.014,
} as const;

/** Window in the side wall: the daylight source and the cool night rim. */
export const WINDOW = {
  /** Centre of the opening on the wall plane. */
  center: [ROOM.sideWallX, 1.52, -0.5] as Vec3,
  /** Opening size: `width` runs along Z, `height` along Y. */
  width: 1.1,
  height: 1.14,
  /** Depth of the reveal, measured outwards (+X) from the wall plane. */
  revealDepth: 0.14,
  /**
   * Direction the window light travels (normalised by consumers): from the
   * window side, downwards, towards the typist. It lights the camera side of
   * his face and throws the shadows of the furniture towards the rear wall.
   * The walls themselves cast no shadow, so every quality tier gets the same
   * overall brightness and the shadow map only adds the object shadows.
   */
  lightDirection: [-0.4, -0.56, 0.73] as Vec3,
} as const;

export const DESK = {
  /** Centre of the top slab. */
  center: [0, 0.725, 0] as Vec3,
  /** Width along X, thickness along Y, depth along Z. */
  size: [1.6, 0.03, 0.78] as Vec3,
  /** Y of the surface every desk object stands on. */
  surfaceY: 0.74,
  /** Inset of the leg frames from the left and right ends. */
  legInset: 0.09,
  legSection: [0.05, 0.03] as Size2,
  /** Felt mat under the keyboard: centre and footprint (X, Z). */
  matCenter: [WORK_X + 0.07, 0.7405, 0.215] as Vec3,
  matSize: [0.74, 0.28] as Size2,
} as const;

export const SEAT = {
  /** Centre of the top of the seat cushion. */
  position: [WORK_X, 0.47, 0.67] as Vec3,
  height: 0.47,
  /** Chair yaw; 0 faces -Z like the character. */
  yaw: 0,
} as const;

/**
 * Skeleton anchors of the seated character. The arms module attaches at the
 * shoulders, the head pivots at `neckBase`, the chair is built around `SEAT`.
 */
export const CHARACTER = {
  pelvis: [WORK_X, 0.565, 0.67] as Vec3,
  chest: [WORK_X, 0.9, 0.635] as Vec3,
  neckBase: [WORK_X, 1.1, 0.625] as Vec3,
  headCenter: [WORK_X, 1.262, 0.6] as Vec3,
  /** His left shoulder joint (the one nearer to the default camera). */
  shoulderLeft: [WORK_X - 0.19, 1.062, 0.63] as Vec3,
  shoulderRight: [WORK_X + 0.19, 1.062, 0.63] as Vec3,
  /** Approximate head radius, used for camera presets and placeholders. */
  headRadius: 0.105,
  /**
   * Resting head yaw: his eyes stay on the screen while the head is turned
   * towards the camera side, so the default view shows a three-quarter face
   * instead of a profile. Add small movements around this pose.
   */
  restHeadYaw: 0.47,
  restHeadPitch: -0.08,
} as const;

/** Bone lengths for the closed-form two-bone arm IK. */
export const ARM = {
  upper: 0.3,
  forearm: 0.262,
  /** Wrist to the knuckle row. */
  palm: 0.095,
  /** Knuckle to fingertip for index, middle, ring, pinky; thumb separately. */
  fingers: [0.078, 0.086, 0.08, 0.064] as readonly number[],
  thumb: 0.062,
} as const;

export const KEYBOARD = {
  /**
   * Centre of the keyboard footprint on the desk surface. Keyboard-local
   * coordinates are a pure translation from here: +x right, +z towards the
   * typist, +y up. The x offset puts the F/J midpoint on WORK_X.
   */
  origin: [WORK_X + 0.01425, DESK.surfaceY, 0.2] as Vec3,
  /** Key pitch (1u) in metres. */
  pitch: 0.019,
  /** Gap between neighbouring keycaps. */
  gap: 0.0026,
  /** Outer case size (X, Z) and height. */
  caseSize: [0.2964, 0.1207] as Size2,
  caseHeight: 0.0085,
  /** Local Y of an unpressed keycap top, and how far a full press sinks. */
  keyTopY: 0.0128,
  keyTravel: 0.0022,
  /**
   * Local Z of each row centre, top to bottom: function row, number row,
   * QWERTY row, home row, bottom letter row, space row.
   */
  rowZ: [-0.048925, -0.030875, -0.011875, 0.007125, 0.026125, 0.045125],
  /** Depth of a cap in the function row, in units of pitch. */
  functionRowDepth: 0.6,
} as const;

export const MONITOR = {
  /** Centre of the visible screen. */
  screenCenter: [WORK_X - 0.02, 1.08, -0.15] as Vec3,
  /** Visible screen size (16:10), matching a 1024 x 640 canvas. */
  screenSize: [0.704, 0.44] as Size2,
  /**
   * The screen faces +Z before rotation. The negative yaw turns it towards
   * the camera side (-X). A face and the screen that face each other cannot
   * both face one camera, so this is a deliberate cheat of about 46 degrees:
   * from the default view the screen keeps roughly half of its width while
   * the character still plausibly looks at its centre. The orbit range ends
   * in an over-the-shoulder view where the screen is nearly frontal.
   */
  yaw: -0.8,
  /** Inner `rotation.x`; negative leans the top edge away from him. */
  tilt: -0.22,
  /** Where the stand touches the desk. */
  standBase: [WORK_X + 0.03, DESK.surfaceY, -0.19] as Vec3,
  bezel: 0.012,
  depth: 0.028,
} as const;

/** On the far end of the desk; its head reaches back over the keyboard. */
export const LAMP = {
  /** Centre of the lamp foot on the desk. */
  base: [0.64, DESK.surfaceY, 0.28] as Vec3,
  /** Elbow joint between the lower and the upper arm. */
  elbow: [0.71, 1.2, 0.34] as Vec3,
  /** Pivot where the shade meets the upper arm; the bulb sits just below. */
  headPivot: [0.36, 1.31, 0.29] as Vec3,
  /** Point on the desk the shade aims at (centre of the warm pool). */
  aim: [0.08, DESK.surfaceY, 0.22] as Vec3,
  shadeRadius: 0.085,
  shadeLength: 0.15,
} as const;

/**
 * Résumé sheet (A4) on a low document stand at the near-left corner of the
 * desk, in front of the monitor. It leans far back so it faces the raised
 * default camera and stays below the screen.
 */
export const RESUME = {
  /** Centre of the sheet. */
  position: [-0.62, 0.842, -0.2] as Vec3,
  /** The sheet faces +Z before rotation; this yaw turns it to the camera. */
  yaw: -1.81,
  /** Inner `rotation.x`; negative leans the top edge back onto the stand. */
  lean: -0.96,
  size: [0.21, 0.297] as Size2,
} as const;

/** Wall frames. `center` is on the wall plane; frames face into the room. */
export const FRAMES = {
  /** His real portrait; anchors the likeness. On the side wall. */
  portrait: {
    wall: "side",
    center: [ROOM.sideWallX, 1.56, 0.52] as Vec3,
    /** Width along the wall, height. */
    size: [0.34, 0.42] as Size2,
  },
  /** Abstract brand print on the rear wall, seen when the room is rotated. */
  print: {
    wall: "rear",
    center: [0.2, 1.52, ROOM.rearWallZ] as Vec3,
    size: [0.42, 0.42] as Size2,
  },
} as const;

/** Floating shelf with the books, on the side wall above his shoulder. */
export const SHELF = {
  wall: "side",
  /** Centre of the board. */
  center: [ROOM.sideWallX - 0.1, 1.46, 1.02] as Vec3,
  /** Length along the wall (Z), board thickness, depth out of the wall. */
  length: 0.54,
  thickness: 0.026,
  depth: 0.2,
} as const;

/** Positions of the small props. Desk props stand on DESK.surfaceY. */
export const PROPS = {
  /** To the right of the keyboard, by his right hand. */
  mug: [0.3, DESK.surfaceY, 0.33] as Vec3,
  phone: [0.34, DESK.surfaceY, 0.06] as Vec3,
  /** Foreground, on the near end of the desk. */
  notebook: [-0.56, DESK.surfaceY, 0.2] as Vec3,
  pen: [-0.45, DESK.surfaceY + 0.0042, 0.22] as Vec3,
  /** Hanging on a hook at the near (left) end of the desk top. */
  headphones: [-0.83, 0.59, 0.14] as Vec3,
  /** A floor plant in the corner behind the chair: base centre of the pot. */
  plant: [0.5, ROOM.floorY, 1.0] as Vec3,
  /** Rug centre on the floor and its footprint (X, Z). */
  rug: [-0.28, 0.004, 0.46] as Vec3,
  rugSize: [2.1, 1.62] as Size2,
} as const;

/* ------------------------------------------------------------------ */
/* Pure helpers                                                       */
/* ------------------------------------------------------------------ */

/** Keyboard-local point to world space (a translation, by construction). */
export function keyboardToWorld(
  localX: number,
  localY: number,
  localZ: number,
): [number, number, number] {
  return [
    KEYBOARD.origin[0] + localX,
    KEYBOARD.origin[1] + localY,
    KEYBOARD.origin[2] + localZ,
  ];
}

/** Unit normal of the screen, pointing at the typist and the camera side. */
export function screenNormal(): [number, number, number] {
  const cosTilt = Math.cos(MONITOR.tilt);
  // Local +Z tilted about X (inner group), then yawed about Y (outer group).
  return [
    Math.sin(MONITOR.yaw) * cosTilt,
    -Math.sin(MONITOR.tilt),
    Math.cos(MONITOR.yaw) * cosTilt,
  ];
}
