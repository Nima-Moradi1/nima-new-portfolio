/**
 * Everything on the head that is skin, as one indexed mesh: the sculpted
 * head, both ears, the neck and the whites of the eyes.
 *
 * Head space: the origin is CHARACTER.headCenter, x is his right, y is up
 * and he faces -z (so z = -f of the "face space" the sculpting modules use).
 * Vertex colours multiply the skin material: stubble under the hair and the
 * beard, lips, a little warmth in the cheeks and soft occlusion in the
 * hollows. That painting is what keeps a small head readable from the
 * default camera, where the geometry alone would be a beige oval.
 */

import type { BufferGeometry } from "three";
import { lerp, smoothstep } from "../math";
import { bell } from "./curve";
import {
  EYE,
  hollowTone,
  lipTone,
  ridgeTone,
  skinPoint,
  type SkinPoint,
} from "./head-features";
import { browCover, stubbleAt } from "./head-hair";
import {
  buildGrid,
  mergeSurfaces,
  segments,
  shade,
  tint,
  TONE,
  type Vertex,
} from "./surface";

const HEAD_INSIDE = [0, 0, 0] as const;
/** 0..1: how strongly the columns crowd towards the centre of the face. */
const FRONT_BIAS = 0.6;

/**
 * Column angle around the head, 0 straight ahead. The face gets about four
 * times the vertex density of the back of the skull, because the nose and
 * the lips are small and the occiput is a smooth dome.
 */
export function faceAngle(u: number): number {
  const turn = 2 * Math.PI * u;
  return turn - FRONT_BIAS * Math.sin(turn);
}

/** Write a face-space point (x right, y up, f forwards) in head space. */
export function writeFace(out: Vertex, x: number, y: number, f: number): void {
  out.x = x;
  out.y = y;
  out.z = -f;
}

function paintSkin(out: Vertex, x: number, y: number, f: number): void {
  // The face-plane fields are only meaningful on the front of the head.
  const face = smoothstep(0.005, 0.035, f);
  const ax = Math.abs(x);
  const hair = Math.max(stubbleAt(x, y, f), face * browCover(x, y));
  tint(out, TONE.hair, TONE.skin, 0.9 * hair);
  const lips = face * lipTone(x, y);
  tint(out, TONE.lip, TONE.skin, 0.8 * lips);
  shade(out, 1 - 0.1 * lips);
  const warmth =
    0.2 * bell(ax - 0.046, 0.017) * bell(y + 0.036, 0.016) +
    0.12 * bell(ax, 0.012) * bell(y + 0.04, 0.01);
  tint(out, TONE.lip, TONE.skin, face * warmth);
  shade(out, (1 - 0.6 * face * hollowTone(x, y)) * (1 + 0.07 * face * ridgeTone(x, y)));
}

const point: SkinPoint = { x: 0, y: 0, f: 0 };

function buildSkull(detail: number): BufferGeometry {
  const columns = segments(144, detail, 48);
  const rows = segments(112, detail, 40);
  return buildGrid(
    { columns, rows, closed: true, inside: HEAD_INSIDE },
    (column, row, out) => {
      skinPoint(row / (rows - 1), faceAngle(column / columns), point);
      writeFace(out, point.x, point.y, point.f);
      paintSkin(out, point.x, point.y, point.f);
    },
  );
}

/**
 * The outer ear: a flat ellipsoid with a raised rim and a hollow bowl,
 * narrower at the lobe, swung out from the skull at the back and leaning
 * back at the top. Its front edge is buried in the head.
 */
export const EAR = {
  x: 0.0785,
  y: -0.009,
  f: -0.015,
  height: 0.031,
  depth: 0.0175,
  thickness: 0.0065,
  /** Angle the back edge stands off the skull. */
  flare: 0.5,
  /** Shear that leans the top of the ear backwards. */
  lean: 0.2,
  bowl: 0.0056,
} as const;

function buildEar(side: 1 | -1, detail: number): BufferGeometry {
  const columns = segments(20, detail, 10);
  const rows = segments(14, detail, 8);
  const cosFlare = Math.cos(EAR.flare);
  const sinFlare = Math.sin(EAR.flare);
  return buildGrid(
    { columns, rows, closed: true, inside: [side * EAR.x, EAR.y, -EAR.f] },
    (column, row, out) => {
      const polar = (row / (rows - 1)) * Math.PI;
      const around = (column / columns) * Math.PI * 2;
      const up = Math.cos(polar);
      const outward = Math.sin(polar) * Math.cos(around);
      const back = Math.sin(polar) * Math.sin(around);
      const lobe = 0.68 + 0.32 * smoothstep(-1, 0.2, up);
      // Only the outer face is hollowed; the rim keeps its full height.
      const bowl =
        outward > 0 ? 1 - smoothstep(0.3, 0.82, Math.hypot(up, back)) : 0;
      const across = (EAR.thickness - EAR.bowl * bowl) * outward;
      const height = EAR.height * up;
      const along = EAR.depth * back * lobe + EAR.lean * height;
      writeFace(
        out,
        side * (EAR.x + across * cosFlare + along * sinFlare),
        EAR.y + height,
        EAR.f - (along * cosFlare - across * sinFlare),
      );
      tint(out, TONE.lip, TONE.skin, 0.14);
      shade(out, 1 - 0.32 * bowl);
    },
  );
}

/**
 * The neck is part of the head mesh: the head pivots at the neck base, so
 * the neck turns with it and its lower end stays hidden inside the collar.
 */
export const NECK = {
  bottom: -0.205,
  top: -0.05,
  halfWidth: [0.058, 0.053],
  halfDepth: [0.061, 0.057],
  /** Depth (f) of the axis at the bottom and at the top: it leans forward. */
  centre: [-0.03, -0.013],
} as const;

function buildNeck(detail: number): BufferGeometry {
  const columns = segments(30, detail, 14);
  const rows = 9;
  return buildGrid(
    { columns, rows, closed: true, inside: [0, -0.12, 0.02] },
    (column, row, out) => {
      const v = row / (rows - 1);
      const angle = (column / columns) * Math.PI * 2;
      const y = lerp(NECK.bottom, NECK.top, v);
      const forwards = Math.cos(angle);
      writeFace(
        out,
        lerp(NECK.halfWidth[0], NECK.halfWidth[1], v) * Math.sin(angle),
        y,
        lerp(NECK.centre[0], NECK.centre[1], v) +
          lerp(NECK.halfDepth[0], NECK.halfDepth[1], v) * forwards,
      );
      // The jaw keeps the light off the top of the throat.
      const underJaw = smoothstep(-0.15, -0.085, y) * (0.55 + 0.45 * forwards);
      shade(out, 1 - 0.26 * Math.max(0, underJaw));
    },
  );
}

/** Angular size of the patch of eyeball behind each pair of lids. */
const WHITE = { azimuth: 1.35, elevation: 0.8 } as const;

function buildEyeWhite(side: 1 | -1, detail: number): BufferGeometry {
  const columns = segments(22, detail, 10);
  const rows = segments(14, detail, 8);
  return buildGrid(
    { columns, rows, inside: [side * EYE.x, EYE.y, -EYE.f] },
    (column, row, out) => {
      const azimuth = lerp(-WHITE.azimuth, WHITE.azimuth, column / (columns - 1));
      const elevation = lerp(-WHITE.elevation, WHITE.elevation, row / (rows - 1));
      const ring = Math.cos(elevation);
      writeFace(
        out,
        side * (EYE.x + EYE.radiusX * Math.sin(azimuth) * ring),
        EYE.y + EYE.radius * Math.sin(elevation),
        EYE.f + EYE.radius * Math.cos(azimuth) * ring,
      );
      tint(out, TONE.eyeWhite, TONE.skin, 1);
      // A lit, paper-white sclera reads as a toy. The upper lid shades it.
      shade(
        out,
        0.8 -
          0.28 * smoothstep(-0.05, 0.33, elevation) -
          0.14 * smoothstep(0.6, 1.2, Math.abs(azimuth)),
      );
    },
  );
}

/** `detail` is the tier's 0.5 / 0.75 / 1 scale for curved surfaces. */
export function buildHeadSkin(detail: number): BufferGeometry {
  return mergeSurfaces([
    buildSkull(detail),
    buildEar(1, detail),
    buildEar(-1, detail),
    buildNeck(detail),
    buildEyeWhite(1, detail),
    buildEyeWhite(-1, detail),
  ]);
}
