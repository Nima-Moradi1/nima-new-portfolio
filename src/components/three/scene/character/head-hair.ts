/**
 * Where hair grows on the head and how long it is: the hairline with its
 * receding corners, the fade on the sides, the raised swept-back top, the
 * trimmed beard joined to a moustache, and the eyebrows.
 *
 * Everything is a field over the skin (face space: x right, y up, f
 * forwards, metres). The hair and beard meshes are the skin surface pushed
 * out by `length`, so wherever a field says "hair" there is hair: a bald
 * spot is impossible by construction. `density` (0 skin, 1 solid hair)
 * tints both the skin underneath and the edge of the shell, which is what
 * makes a fade read as a fade and a trimmed beard as stubble at its border.
 */

import { clamp01, lerp, smoothstep } from "../math";
import { bell, createCurve, grain } from "./curve";
import { MOUTH, mouthLine } from "./head-features";

export type HairSample = {
  /** How far the shell stands off the skin; negative means "no hair here". */
  length: number;
  density: number;
  /** -1..1 strand pattern, for a little tonal variation along the comb. */
  strand: number;
  /** 0..1: how much the offset points up instead of straight out. */
  lift: number;
};

export function createHairSample(): HairSample {
  return { length: 0, density: 0, strand: 0, lift: 0 };
}

const DEGREES = Math.PI / 180;
/** The axis the side angle is measured around runs just behind the centre. */
const AXIS_F = -0.008;
/** Shells start this far under the skin so their edge is a clean line. */
const SUNK = 0.0006;
/** How far the scalp hair stands off the skin at the hairline itself. */
const HAIRLINE_LIP = 0.0012;

/** 0 on the centre line of the face, PI/2 at the ear, PI at the nape. */
export function sideAngle(x: number, f: number): number {
  return Math.atan2(Math.abs(x), f - AXIS_F);
}

const angles = (degrees: readonly number[]) =>
  degrees.map((value) => value * DEGREES);

/**
 * Lower edge of the scalp hair by side angle: a slight peak in the middle,
 * corners that recede, the temple point, the sideburn in front of the ear
 * and the neckline behind it.
 */
export const hairline = createCurve(
  angles([0, 14, 27, 40, 52, 62, 69, 74, 100, 112, 135, 160, 180]),
  [
    0.07, 0.0725, 0.084, 0.086, 0.06, 0.036, 0.01, -0.03, -0.03, -0.04, -0.054,
    -0.062, -0.064,
  ],
);

/**
 * Upper edge of the beard by side angle: under the nose, around the mouth,
 * low across the cheek, then up to meet the sideburn. It stops behind the
 * angle of the jaw.
 */
export const beardLine = createCurve(
  angles([0, 12, 20, 30, 45, 60, 70, 78, 95, 104, 120]),
  [
    -0.0545, -0.055, -0.061, -0.067, -0.063, -0.053, -0.042, -0.031, -0.028,
    -0.075, -0.2,
  ],
);

export function hairAt(
  x: number,
  y: number,
  f: number,
  out: HairSample,
): HairSample {
  const side = sideAngle(x, f);
  const margin = y - hairline(side);
  // The front grows long right from the hairline; the sides are clipped
  // short and only reach full length above the parietal ridge.
  const front = 1 - smoothstep(0.75, 1.1, side);
  const top = Math.max(front, smoothstep(0.04, 0.085, y));
  const sideLength = 0.0028 + 0.0062 * smoothstep(-0.035, 0.055, y);
  const topLength = 0.013 + 0.015 * smoothstep(-0.03, 0.075, f);
  // Two comb frequencies that drift against each other: never a regular rib.
  const strand =
    top *
    (0.62 * Math.sin(x * 560 + 1.6 * Math.sin(f * 70 + y * 40)) +
      0.38 * Math.sin(x * 910 + 2.3 * Math.sin(f * 43 - y * 61) + 1.7));
  const edge = smoothstep(-0.0015, lerp(0.014, 0.009, front), margin);
  // A hair's breadth of standoff right at the border: without it the shell
  // leaves the skin at a grazing angle and the hairline comes out stepped.
  const lip = HAIRLINE_LIP * smoothstep(-0.0015, 0.001, margin);
  out.length =
    lerp(sideLength, topLength, top) * edge * (1 + 0.06 * strand) + lip - SUNK;
  out.strand = strand;
  out.lift = front * smoothstep(0.045, 0.075, y);
  const fade = lerp(0.3 + 0.7 * smoothstep(-0.03, 0.045, y), 1, front);
  out.density = smoothstep(-0.004, lerp(0.01, 0.004, front), margin) * fade;
  return out;
}

/**
 * 1 on the lips (no beard there), 0 around them. The zone is a lens that
 * narrows to the corners of the mouth like the lips do; a rectangle here
 * reads as a letterbox cut into the beard.
 */
function lipZone(x: number, y: number): number {
  const ax = Math.abs(x);
  const dy = y - mouthLine(ax);
  const taper = Math.min(1, ax / MOUTH.halfWidth);
  const top = 0.005 * (1 - 0.58 * taper);
  const bottom = 0.0088 * (1 - 0.48 * taper);
  return (
    (1 - smoothstep(MOUTH.halfWidth - 0.002, MOUTH.halfWidth + 0.001, ax)) *
    smoothstep(-bottom - 0.0012, -bottom + 0.0004, dy) *
    (1 - smoothstep(top - 0.0004, top + 0.0012, dy))
  );
}

export function beardAt(
  x: number,
  y: number,
  f: number,
  out: HairSample,
): HairSample {
  const side = sideAngle(x, f);
  const margin = beardLine(side) - y;
  const lips = lipZone(x, y);
  const chin = bell(x, 0.03) * smoothstep(0.075, 0.1, -y);
  const moustache = bell(x, 0.02) * bell(y + 0.061, 0.006);
  // Towards the ear the beard thins into the faded sideburn.
  const thin = lerp(
    1,
    0.5 + 0.5 * smoothstep(0.028, 0.06, -y),
    smoothstep(0.9, 1.25, side),
  );
  const edge = smoothstep(-0.0015, 0.006, margin) * (1 - lips);
  const rough = 0.85 + 0.15 * grain(x * 900, y * 900, f * 900);
  out.length =
    (0.002 + 0.0012 * chin + 0.0008 * moustache) * edge * rough * thin - SUNK;
  out.strand = rough - 0.85;
  out.lift = 0;
  out.density =
    (0.8 + 0.14 * chin) *
    smoothstep(-0.004, 0.009, margin) *
    (1 - 0.8 * lips) *
    thin;
  return out;
}

/** Combined darkening of the skin by scalp hair and beard at a point. */
export function stubbleAt(x: number, y: number, f: number): number {
  const scalp = hairAt(x, y, f, scratch).density;
  const beard = beardAt(x, y, f, scratch).density;
  return clamp01(Math.max(scalp, beard));
}

const scratch = createHairSample();

/** Inner and outer end of one eyebrow, measured from the centre line. */
export const BROW = { inner: 0.0095, outer: 0.055 } as const;

/**
 * 0..1 cover of an eyebrow at a point of the face plane: thick and almost
 * straight, a touch higher two thirds along, tapering to the tail.
 */
export function browCover(x: number, y: number): number {
  const ax = Math.abs(x);
  const s = clamp01((ax - BROW.inner) / (BROW.outer - BROW.inner));
  const centre = 0.0068 + 0.003 * s - 0.0045 * s * s * s;
  const halfHeight = 0.0042 * (1 - 0.5 * Math.pow(s, 1.5));
  const along =
    smoothstep(BROW.inner - 0.0015, BROW.inner + 0.0035, ax) *
    (1 - smoothstep(BROW.outer - 0.006, BROW.outer, ax));
  const across = 1 - smoothstep(0.7, 1.15, Math.abs(y - centre) / halfHeight);
  return along * across;
}
