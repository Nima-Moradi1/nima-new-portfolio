/**
 * Geometry helpers for building static objects as ONE merged mesh per
 * material, which is how the scene stays inside its draw-call budget.
 *
 * Typical use inside `useMemo`:
 *   const geometry = mergeParts([
 *     boxPart([0.05, 0.7, 0.03], [x, 0.35, z]),
 *     tubePart([x0, y0, z0], [x1, y1, z1], 0.01),
 *   ]);
 * and dispose the result in an effect cleanup (see `useDisposable`).
 */

import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  Euler,
  ExtrudeGeometry,
  Matrix4,
  Quaternion,
  Shape,
  Vector3,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Vec3 } from "./layout";

const matrix = new Matrix4();
const quaternion = new Quaternion();
const euler = new Euler();
const scale = new Vector3(1, 1, 1);
const position = new Vector3();
const up = new Vector3(0, 1, 0);
const direction = new Vector3();
const color = new Color();

/** Move (and optionally rotate, Euler XYZ) a geometry in place. */
export function place<T extends BufferGeometry>(
  geometry: T,
  center: Vec3,
  rotation?: Vec3,
): T {
  if (rotation) euler.set(rotation[0], rotation[1], rotation[2]);
  else euler.set(0, 0, 0);
  quaternion.setFromEuler(euler);
  position.set(center[0], center[1], center[2]);
  geometry.applyMatrix4(matrix.compose(position, quaternion, scale));
  return geometry;
}

/** A box of `size` centred at `center`. */
export function boxPart(size: Vec3, center: Vec3, rotation?: Vec3) {
  return place(new BoxGeometry(size[0], size[1], size[2]), center, rotation);
}

/** An upright cylinder (or cone frustum) centred at `center`. */
export function cylinderPart(
  radiusTop: number,
  radiusBottom: number,
  height: number,
  center: Vec3,
  segments = 16,
  rotation?: Vec3,
) {
  return place(
    new CylinderGeometry(radiusTop, radiusBottom, height, segments),
    center,
    rotation,
  );
}

/** A round bar from `from` to `to`: legs, lamp arms, cables. */
export function tubePart(from: Vec3, to: Vec3, radius: number, segments = 10) {
  direction.set(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  const length = direction.length();
  const geometry = new CylinderGeometry(radius, radius, length, segments);
  quaternion.setFromUnitVectors(up, direction.normalize());
  position.set(
    (from[0] + to[0]) / 2,
    (from[1] + to[1]) / 2,
    (from[2] + to[2]) / 2,
  );
  geometry.applyMatrix4(matrix.compose(position, quaternion, scale));
  return geometry;
}

/**
 * A horizontal slab with rounded corners and a small edge bevel, centred on
 * the origin with its top face at y = thickness / 2. UVs are planar in X/Z
 * (0..1 across the footprint) so wood grain runs along X.
 */
export function slabPart(
  width: number,
  depth: number,
  thickness: number,
  cornerRadius: number,
  bevel = 0.003,
): BufferGeometry {
  const w = width / 2 - bevel;
  const d = depth / 2 - bevel;
  const r = Math.min(cornerRadius, w, d);
  const shape = new Shape();
  shape.moveTo(-w + r, -d);
  shape.lineTo(w - r, -d);
  shape.quadraticCurveTo(w, -d, w, -d + r);
  shape.lineTo(w, d - r);
  shape.quadraticCurveTo(w, d, w - r, d);
  shape.lineTo(-w + r, d);
  shape.quadraticCurveTo(-w, d, -w, d - r);
  shape.lineTo(-w, -d + r);
  shape.quadraticCurveTo(-w, -d, -w + r, -d);
  const geometry = new ExtrudeGeometry(shape, {
    depth: thickness - bevel * 2,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 6,
  });
  // The extrusion runs along +Z; lay it flat and centre it vertically.
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, -thickness / 2 + bevel, 0);
  const positions = geometry.getAttribute("position");
  const uv = geometry.getAttribute("uv");
  for (let i = 0; i < positions.count; i++) {
    uv.setXY(
      i,
      positions.getX(i) / width + 0.5,
      positions.getZ(i) / depth + 0.5,
    );
  }
  uv.needsUpdate = true;
  return geometry;
}

/**
 * Give every vertex one colour (multiplied by `shade`), for use with the
 * `painted` and `wall` materials. Returns the same geometry.
 */
export function paint<T extends BufferGeometry>(
  geometry: T,
  hex: string,
  shade = 1,
): T {
  const count = geometry.getAttribute("position").count;
  const colors = new Float32Array(count * 3);
  color.set(hex).multiplyScalar(shade);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  geometry.setAttribute("color", new BufferAttribute(colors, 3));
  return geometry;
}

/**
 * Merge parts into one geometry and dispose the inputs. All parts must carry
 * the same attributes (either all painted or none).
 */
export function mergeParts(parts: BufferGeometry[]): BufferGeometry {
  const flat = parts.map((part) => (part.index ? part.toNonIndexed() : part));
  const merged = mergeGeometries(flat, false);
  for (const part of parts) part.dispose();
  for (const part of flat) part.dispose();
  if (!merged) throw new Error("Parts with mismatched attributes cannot merge");
  return merged;
}
