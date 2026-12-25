/**
 * The face, sculpted on the front half of the bare head as a height field:
 * brow ridge, cheekbones, nose with a bridge, a tip and wings, lips, chin,
 * and the two sockets the eyes sit in.
 *
 * Face space as in head-profile.ts (x right, y up, f forwards, metres).
 * Every feature is a named, bounded bump, so a proportion can be corrected
 * by changing one number.
 */

import { smoothstep } from "../math";
import { bell } from "./curve";
import {
  createSection,
  frontDepth,
  ringPoint,
  rowOf,
  sectionAt,
  type RingPoint,
  type Section,
} from "./head-profile";

/**
 * One eye: an ellipsoid of revolution about the x axis (so a lid can close
 * by turning about that axis), wider than deep because the visible eye is
 * wider than an eyeball. Mirrored for the other side.
 */
export const EYE = {
  x: 0.031,
  y: -0.009,
  f: 0.069,
  radiusX: 0.0152,
  radius: 0.0135,
  /** How far the lids stand off the eyeball. */
  lid: 0.0015,
  /** Half of the opening, as an angle around the vertical axis. */
  halfAngle: 1.12,
  /** Opening above and below the eye centre, as angles of elevation. */
  up: 0.36,
  down: 0.37,
  /** The outer corner sits a little higher than the inner one. */
  tilt: 0.06,
} as const;

/** Where the nose starts between the eyes and where its tip is. */
export const NOSE = { top: -0.004, tip: -0.043 } as const;
export const MOUTH = { y: -0.0715, halfWidth: 0.0245 } as const;

/** Height of the line between the lips; the corners turn up a little. */
export function mouthLine(x: number): number {
  const u = x / MOUTH.halfWidth;
  return MOUTH.y + 0.0026 * u * u;
}

function noseDepth(ax: number, y: number): number {
  const along = (NOSE.top - y) / (NOSE.top - NOSE.tip);
  const v = Math.min(Math.max(along, 0), 1);
  // The ridge grows out of the brow, peaks at the tip and tucks back under.
  const fadeIn = 1 - smoothstep(NOSE.top, NOSE.top + 0.016, y);
  const fadeOut = 1 - smoothstep(1, 1.24, along);
  const height = (0.0015 + 0.0205 * Math.pow(v, 1.15)) * fadeIn * fadeOut;
  const halfWidth = 0.0078 + 0.0082 * v * v;
  const s = Math.min(1, ax / halfWidth);
  const ridge = height * 0.5 * (1 + Math.cos(Math.PI * s));
  const tip = 0.0042 * bell(ax, 0.0085) * bell(y + 0.041, 0.007);
  const wings = 0.0062 * bell(ax - 0.0145, 0.0055) * bell(y + 0.0455, 0.0058);
  return ridge + tip + wings;
}

function mouthDepth(ax: number, y: number): number {
  const dy = y - mouthLine(ax);
  const across = 1 - smoothstep(0.016, 0.028, ax);
  const upper = 0.003 * bell(dy - 0.0038, 0.003);
  const lower =
    0.0042 * bell(dy + 0.0048, 0.0038) * (1 - 0.3 * Math.min(1, ax / 0.025));
  const groove = 0.002 * bell(dy, 0.002) * (1 - smoothstep(0.022, 0.031, ax));
  return (upper + lower) * across - groove;
}

/** Sum of the facial features at a point of the face plane. */
export function featureDepth(x: number, y: number): number {
  const ax = Math.abs(x);
  const brow =
    0.0022 *
    bell(y - 0.011, 0.0075) *
    (1 - smoothstep(0.045, 0.066, ax)) *
    (0.75 + 0.25 * bell(ax - 0.03, 0.02));
  const cheekbone = 0.003 * bell(ax - 0.05, 0.016) * bell(y + 0.03, 0.013);
  const cheek = 0.003 * bell(ax - 0.04, 0.02) * bell(y + 0.052, 0.02);
  const chin = 0.0035 * bell(ax, 0.017) * bell(y + 0.102, 0.012);
  const underLip = 0.0015 * bell(ax, 0.018) * bell(y + 0.088, 0.005);
  return (
    brow +
    cheekbone +
    cheek +
    chin -
    underLip +
    noseDepth(ax, y) +
    mouthDepth(ax, y)
  );
}

/** 1 inside the eye region, 0 well outside it. */
export function socketWeight(x: number, y: number): number {
  const rho = Math.hypot((Math.abs(x) - EYE.x) / 0.0165, (y - EYE.y) / 0.0088);
  return 1 - smoothstep(0.78, 1.65, rho);
}

/**
 * Pull the skin back so it lies just under the eye: the lids (a shell
 * around the eye, built separately) then rise out of the face along a
 * clean line instead of a ball being pushed through a hole.
 */
function socket(x: number, y: number, depth: number): number {
  const weight = socketWeight(x, y);
  if (weight <= 0) return depth;
  const inset = 0.0015;
  const dx = (Math.abs(x) - EYE.x) / (EYE.radiusX - inset);
  const dy = (y - EYE.y) / (EYE.radius - inset);
  const dome = Math.sqrt(Math.max(0.12, 1 - dx * dx - dy * dy));
  const target = Math.min(depth, EYE.f + (EYE.radius - inset) * dome);
  return depth + (target - depth) * weight;
}

/** Features fade out towards the side of the head, where the face ends. */
function featureWeight(section: Section, x: number): number {
  if (section.halfWidth < 1e-6) return 0;
  return 1 - smoothstep(0.84, 1, Math.abs(x) / section.halfWidth);
}

function sculpt(section: Section, x: number): number {
  const base = frontDepth(section, x);
  const weight = featureWeight(section, x);
  if (weight <= 0) return base;
  const depth = base + featureDepth(x, section.y) * weight;
  return base + (socket(x, section.y, depth) - base) * weight;
}

const scratchSection = createSection();
const scratchRing: RingPoint = { x: 0, f: 0 };

/** Depth of the finished skin at a point of the face plane (front half). */
export function faceDepth(x: number, y: number): number {
  return sculpt(sectionAt(rowOf(y), scratchSection), x);
}

export type SkinPoint = { x: number; y: number; f: number };

/**
 * A point of the finished skin. `t` runs from the crown (0) to the pole
 * under the chin (1), `angle` around the head with 0 straight ahead.
 */
export function skinPoint(t: number, angle: number, out: SkinPoint): SkinPoint {
  const section = sectionAt(t, scratchSection);
  const ring = ringPoint(section, angle, scratchRing);
  out.x = ring.x;
  out.y = section.y;
  out.f = Math.cos(angle) > 0 ? sculpt(section, ring.x) : ring.f;
  return out;
}

/** 0..1: how much of the lip colour a point of the face takes. */
export function lipTone(x: number, y: number): number {
  const ax = Math.abs(x);
  const dy = y - mouthLine(ax);
  const across = 1 - smoothstep(0.019, 0.0255, ax);
  // The upper lip thins towards the corners; the lower one is fuller.
  const upperTop = 0.0062 * (1 - 0.55 * Math.min(1, ax / 0.025));
  const upper = smoothstep(0, 0.0012, dy) * (1 - smoothstep(upperTop - 0.0015, upperTop, dy));
  const lowerEnd = 0.0098 * (1 - 0.45 * Math.min(1, ax / 0.025));
  const lower = smoothstep(0, 0.0012, -dy) * (1 - smoothstep(lowerEnd - 0.002, lowerEnd, -dy));
  return Math.max(upper, lower) * across;
}

/** 0..1: soft occlusion in the hollows of the face (not cast shadows). */
export function hollowTone(x: number, y: number): number {
  const ax = Math.abs(x);
  const sockets = 0.55 * socketWeight(x, y);
  const underNose = 0.8 * bell(ax - 0.0075, 0.0045) * bell(y + 0.0505, 0.0032);
  const noseBase = 0.35 * bell(ax, 0.016) * bell(y + 0.053, 0.004);
  const underLip = 0.3 * bell(ax, 0.016) * bell(y + 0.087, 0.004);
  const wingCrease = 0.3 * bell(ax - 0.021, 0.004) * bell(y + 0.046, 0.008);
  return Math.min(1, sockets + underNose + noseBase + underLip + wingCrease);
}
