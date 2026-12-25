/**
 * The numbers behind the desk lamp: where its joints, head and bulb are and
 * how the light answers the switch. Pure (no three.js), so it is unit-tested.
 *
 * Everything that animates is a function of one input, the palette's
 * `lampLevel` (0 = off in the light theme, 1 = on in the dark theme). The
 * theme tween moves that level for about 400 ms and then stops, so the lamp
 * needs no clock of its own and rendering stops with the tween.
 */

import { LAMP, type Vec3 } from "../layout";
import { clamp01, smoothstep } from "../math";

type Triple = [number, number, number];

function subtract(a: Vec3, b: Vec3): Triple {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function cross(a: Vec3, b: Vec3): Triple {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function normalize(value: Vec3): Triple {
  const length = Math.hypot(value[0], value[1], value[2]) || 1;
  return [value[0] / length, value[1] / length, value[2] / length];
}

/** A point `distance` metres from `origin` along a unit `axis`. */
export function along(origin: Vec3, axis: Vec3, distance: number): Triple {
  return [
    origin[0] + axis[0] * distance,
    origin[1] + axis[1] * distance,
    origin[2] + axis[2] * distance,
  ];
}

/** Top of the swivel on the weighted foot, where the lower arm starts. */
export const BASE_JOINT: Vec3 = [LAMP.base[0], LAMP.base[1] + 0.05, LAMP.base[2]];

/** Unit vector from the head pivot to the point on the desk it lights. */
export const AIM: Vec3 = normalize(subtract(LAMP.aim, LAMP.headPivot));

/**
 * Both arm hinges turn about one axis, the normal of the plane the two arms
 * lie in, like the parallel hinges of a real task lamp.
 */
export const HINGE_AXIS: Vec3 = normalize(
  cross(subtract(LAMP.elbow, BASE_JOINT), subtract(LAMP.headPivot, LAMP.elbow)),
);

export const BULB_RADIUS = 0.03;
/**
 * The globe sits low in the shade, its underside just inside the rim, so it
 * is visible from the raised default camera and not only from below.
 */
export const BULB_DISTANCE = LAMP.shadeLength - BULB_RADIUS - 0.014;
export const BULB: Vec3 = along(LAMP.headPivot, AIM, BULB_DISTANCE);

/** Candela of the spot at full level; tuned against the dark palette. */
export const SPOT_CANDELA = 10;
/** Half angle of the spot: the pool covers the keyboard, mug and mat. */
export const SPOT_ANGLE = 0.74;
/** The soft bounce that warms the wall, the shelf and his shoulder. */
export const FILL_CANDELA = 0.75;
/** The head dips this far (radians) half-way through a switch. */
export const MAX_NOD = 0.07;
/** A hovered lamp that is off glows this much, as an invitation. */
export const HOVER_GLOW = 0.2;

/**
 * Filament warm-up: nothing for the first instant of the switch, then a
 * quick rise. Turning off runs the same curve backwards, an afterglow.
 */
export function filament(level: number): number {
  const eased = smoothstep(0.08, 0.92, clamp01(level));
  return eased * eased;
}

/** The light on the desk follows the filament a touch later. */
export function spotLevel(level: number): number {
  return smoothstep(0.2, 1, clamp01(level));
}

/** The visible beam only appears once the bulb is properly bright. */
export function beamLevel(level: number): number {
  const eased = smoothstep(0.35, 1, clamp01(level));
  return eased * eased;
}

/**
 * The press on the head: it dips while the level travels and is back at rest
 * at both ends, so the resting pose is identical in both themes.
 */
export function nod(level: number): number {
  return Math.sin(Math.PI * clamp01(level)) * MAX_NOD;
}

/** Brightness of the bulb and the inside of the shade, hover included. */
export function glowLevel(level: number, hover: number): number {
  return Math.max(filament(level), clamp01(hover) * HOVER_GLOW);
}
