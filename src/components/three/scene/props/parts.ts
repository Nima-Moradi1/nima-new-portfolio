/**
 * Geometry helpers shared by the props and the lamp, on top of ../geometry.
 * Everything returns a plain BufferGeometry with position, normal and uv, so
 * the results can be painted and merged into one mesh per material.
 */

import {
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  LatheGeometry,
  Matrix4,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
} from "three";
import { mergeParts, paint, place } from "../geometry";
import type { Vec3 } from "../layout";
import { clamp01, lerp } from "../math";

/** Points of a half outline: distance from the axis, height. */
export type Profile = ReadonlyArray<readonly [radius: number, y: number]>;

const matrix = new Matrix4();
const quaternion = new Quaternion();
const unitScale = new Vector3(1, 1, 1);
const position = new Vector3();
const up = new Vector3(0, 1, 0);
const direction = new Vector3();
const from = new Color();
const to = new Color();

/**
 * Revolve a profile around the Y axis. Listed bottom to top the surface
 * faces outwards; listed top to bottom it faces the axis (the inside of a
 * cup or a lamp shade).
 */
export function lathePart(profile: Profile, segments = 24): BufferGeometry {
  return new LatheGeometry(
    profile.map(([radius, y]) => new Vector2(radius, y)),
    segments,
  );
}

export function spherePart(radius: number, center: Vec3, segments = 16) {
  return place(
    new SphereGeometry(radius, segments, Math.max(6, Math.round(segments * 0.66))),
    center,
  );
}

/** A ring (or an arc of one) lying in the XY plane before `rotation`. */
export function torusPart(
  radius: number,
  tube: number,
  center: Vec3,
  rotation?: Vec3,
  arc = Math.PI * 2,
  tubularSegments = 24,
) {
  return place(new TorusGeometry(radius, tube, 8, tubularSegments, arc), center, rotation);
}

/** A round bar from `start` to `end` whose radius may change along the way. */
export function taperPart(
  start: Vec3,
  end: Vec3,
  radiusStart: number,
  radiusEnd: number,
  segments = 10,
) {
  direction.set(end[0] - start[0], end[1] - start[1], end[2] - start[2]);
  const length = direction.length();
  const geometry = new CylinderGeometry(radiusEnd, radiusStart, length, segments);
  quaternion.setFromUnitVectors(up, direction.normalize());
  position.set(
    (start[0] + end[0]) / 2,
    (start[1] + end[1]) / 2,
    (start[2] + end[2]) / 2,
  );
  geometry.applyMatrix4(matrix.compose(position, quaternion, unitScale));
  return geometry;
}

/** Merge parts that were modelled around the origin, then move the result. */
export function assemble(parts: BufferGeometry[], center: Vec3, rotation?: Vec3) {
  return place(mergeParts(parts), center, rotation);
}

/**
 * Vertex colours that blend from one colour to another between two heights.
 * Used where a single flat tone would look like plastic: leaves, glazes.
 */
export function paintGradient<T extends BufferGeometry>(
  geometry: T,
  fromHex: string,
  toHex: string,
  fromY: number,
  toY: number,
): T {
  const positions = geometry.getAttribute("position");
  const colors = new Float32Array(positions.count * 3);
  from.set(fromHex);
  to.set(toHex);
  const span = toY - fromY || 1;
  for (let i = 0; i < positions.count; i++) {
    const amount = clamp01((positions.getY(i) - fromY) / span);
    colors[i * 3] = lerp(from.r, to.r, amount);
    colors[i * 3 + 1] = lerp(from.g, to.g, amount);
    colors[i * 3 + 2] = lerp(from.b, to.b, amount);
  }
  geometry.setAttribute("color", new BufferAttribute(colors, 3));
  return geometry;
}

/** Point every vertex of a face at one spot of a texture (a flat colour). */
export function pinUv<T extends BufferGeometry>(geometry: T, u: number, v: number): T {
  const uv = geometry.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setXY(i, u, v);
  uv.needsUpdate = true;
  return geometry;
}

/** Squeeze a geometry's 0..1 UVs into a box of a texture atlas. */
export function mapUv<T extends BufferGeometry>(
  geometry: T,
  [u0, v0, u1, v1]: readonly [number, number, number, number],
): T {
  const uv = geometry.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, lerp(u0, u1, uv.getX(i)), lerp(v0, v1, uv.getY(i)));
  }
  uv.needsUpdate = true;
  return geometry;
}

/** Paint several parts one colour; returns them for spreading into a list. */
export function tint(parts: BufferGeometry[], hex: string, shade = 1) {
  return parts.map((part) => paint(part, hex, shade));
}

/**
 * A sphere squashed into an ellipsoid around the origin: pebbles, cushions,
 * the leaves of a succulent. `radii` are the half extents along X, Y and Z.
 */
export function ellipsoidPart(radii: Vec3, segments = 12) {
  return new SphereGeometry(1, segments, Math.max(6, Math.round(segments * 0.66))).scale(
    radii[0],
    radii[1],
    radii[2],
  );
}
