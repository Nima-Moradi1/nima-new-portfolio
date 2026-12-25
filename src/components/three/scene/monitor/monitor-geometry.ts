/**
 * Geometry of the display: a slim panel with a finished back, and an
 * aluminium stand. Two meshes, because they are two materials.
 *
 * The panel is built in screen space (origin at the centre of the visible
 * screen, +z out of the glass), the stand in "stand space": origin at the
 * foot on the desk, yawed like the screen but not tilted. `standMount` is
 * the one number both share: where the hinge meets the back of the panel.
 */

import type { BufferGeometry } from "three";
import { cylinderPart, mergeParts, place, slabPart } from "../geometry";
import { MONITOR, type Vec3 } from "../layout";

const [SCREEN_WIDTH, SCREEN_HEIGHT] = MONITOR.screenSize;
export const OUTER_WIDTH = SCREEN_WIDTH + MONITOR.bezel * 2;
export const OUTER_HEIGHT = SCREEN_HEIGHT + MONITOR.bezel * 2;

/** Thickness of the panel at its edge; the housing behind it is deeper. */
export const EDGE_THICKNESS = 0.011;
/** The frame sits this far behind the glass, so the two never z-fight. */
const GLASS_PROUD = 0.0006;
const HOUSING_SIZE: readonly [number, number] = [0.47, 0.29];
/** The hinge meets the panel a little below the centre of the screen. */
const MOUNT_Y = -0.035;
const MOUNT_RADIUS = 0.036;
const HINGE_RADIUS = 0.016;
const HINGE_LENGTH = 0.078;

const FOOT_SIZE: readonly [number, number] = [0.25, 0.185];
const FOOT_THICKNESS = 0.007;
/** The foot reaches forward under the screen, where the weight is. */
const FOOT_FORWARD = 0.022;
const NECK_WIDTH = 0.058;
const NECK_THICKNESS = 0.014;

/** A rounded slab standing upright in the XY plane, front face at `front`. */
function uprightSlab(
  width: number,
  height: number,
  thickness: number,
  corner: number,
  bevel: number,
  centerY: number,
  front: number,
): BufferGeometry {
  const slab = slabPart(width, height, thickness, corner, bevel);
  return place(slab, [0, centerY, front - thickness / 2], [Math.PI / 2, 0, 0]);
}

/** Frame, housing and hinge plate, in screen space. */
export function buildPanelGeometry(): BufferGeometry {
  const back = -GLASS_PROUD - EDGE_THICKNESS;
  const housingDepth = MONITOR.depth - EDGE_THICKNESS;
  return mergeParts([
    uprightSlab(OUTER_WIDTH, OUTER_HEIGHT, EDGE_THICKNESS, 0.011, 0.0028, 0, -GLASS_PROUD),
    // The electronics: a soft pillow on the back, so the edge stays thin.
    uprightSlab(HOUSING_SIZE[0], HOUSING_SIZE[1], housingDepth + 0.004, 0.06, 0.009, -0.012, back + 0.004),
    cylinderPart(MOUNT_RADIUS, MOUNT_RADIUS * 0.94, 0.012, [0, MOUNT_Y, -MONITOR.depth - 0.004], 28, [
      Math.PI / 2,
      0,
      0,
    ]),
  ]);
}

/**
 * Where the hinge is, in stand space: the screen centre seen from the foot,
 * plus the tilted offset from the screen centre to the back of the panel.
 */
export function standMount(): Vec3 {
  const dx = MONITOR.screenCenter[0] - MONITOR.standBase[0];
  const dy = MONITOR.screenCenter[1] - MONITOR.standBase[1];
  const dz = MONITOR.screenCenter[2] - MONITOR.standBase[2];
  const cosYaw = Math.cos(MONITOR.yaw);
  const sinYaw = Math.sin(MONITOR.yaw);
  const cosTilt = Math.cos(MONITOR.tilt);
  const sinTilt = Math.sin(MONITOR.tilt);
  const localY = MOUNT_Y;
  const localZ = -MONITOR.depth - 0.004 - HINGE_RADIUS * 0.6;
  return [
    dx * cosYaw - dz * sinYaw,
    dy + localY * cosTilt - localZ * sinTilt,
    dx * sinYaw + dz * cosYaw + localY * sinTilt + localZ * cosTilt,
  ];
}

/** Foot, neck and hinge barrel, in stand space. */
export function buildStandGeometry(): BufferGeometry {
  const [mx, my, mz] = standMount();
  const foot = slabPart(FOOT_SIZE[0], FOOT_SIZE[1], FOOT_THICKNESS, 0.05, 0.0022);
  foot.translate(mx, FOOT_THICKNESS / 2, FOOT_FORWARD);

  // The neck is a flat bar from the back of the foot up to the hinge.
  const rise = my - FOOT_THICKNESS / 2;
  const run = mz - -0.012;
  const length = Math.hypot(rise, run);
  const neck = slabPart(NECK_WIDTH, length + 0.012, NECK_THICKNESS, 0.006, 0.0028);
  place(neck, [mx, FOOT_THICKNESS / 2 + rise / 2, -0.012 + run / 2], [
    Math.atan2(-rise, run),
    0,
    0,
  ]);

  const hinge = cylinderPart(HINGE_RADIUS, HINGE_RADIUS, HINGE_LENGTH, [mx, my, mz], 20, [
    0,
    0,
    Math.PI / 2,
  ]);
  return mergeParts([foot, neck, hinge]);
}
