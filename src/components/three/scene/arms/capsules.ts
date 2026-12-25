/**
 * Every skin part of both arms is one instanced capsule: a bone with a
 * sphere at each end. Neighbouring bones share their joint sphere, so the
 * knuckles and the elbow stay round and closed however the joints bend.
 *
 * Scaling a capsule would squash its caps, so the shared geometry is a unit
 * sphere cut at the equator and the vertex shader builds the real shape per
 * instance: the upper half is resized to the end radius and pushed along
 * the bone. The instance matrix carries the start radius, which also keeps
 * each part a sensible small sphere in passes that ignore the shader (the
 * baked contact shadows).
 */

import {
  BufferAttribute,
  BufferGeometry,
  Matrix4,
  MeshDepthMaterial,
  RGBADepthPacking,
  Vector3,
  type InstancedMesh,
  type MeshStandardMaterial,
  type WebGLProgramParametersWithUniforms,
} from "three";

/**
 * A unit sphere with a doubled equator. `aTop` is 1 on the half that moves
 * to the far end of the bone (+Y) and 0 on the half that stays at its start.
 */
export function buildCapsuleGeometry(radial: number, rings: number): BufferGeometry {
  const rows = (rings + 1) * 2;
  const columns = radial + 1;
  const positions = new Float32Array(rows * columns * 3);
  const tops = new Float32Array(rows * columns);
  for (let row = 0; row < rows; row++) {
    const top = row > rings ? 1 : 0;
    const step = top ? row - rings - 1 : row;
    const latitude = ((step / rings - (top ? 0 : 1)) * Math.PI) / 2;
    const y = Math.sin(latitude);
    const ring = Math.cos(latitude);
    for (let column = 0; column < columns; column++) {
      const angle = (column / radial) * Math.PI * 2;
      const i = row * columns + column;
      positions[i * 3] = ring * Math.cos(angle);
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = ring * Math.sin(angle);
      tops[i] = top;
    }
  }
  const indices: number[] = [];
  for (let row = 0; row < rows - 1; row++) {
    for (let column = 0; column < radial; column++) {
      const a = row * columns + column;
      const b = a + columns;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  // On a unit sphere the normal is the position.
  geometry.setAttribute("normal", new BufferAttribute(positions.slice(), 3));
  geometry.setAttribute("aTop", new BufferAttribute(tops, 1));
  geometry.setIndex(indices);
  return geometry;
}

const CAPSULE_PARS = /* glsl */ `
  attribute float aTop;
  attribute vec2 aShape;
`;
/** aShape.x = end radius / start radius, aShape.y = length / start radius. */
const CAPSULE = /* glsl */ `
  vec3 transformed = position * mix(1.0, aShape.x, aTop);
  transformed.y += aTop * aShape.y;
`;

function patchCapsule(shader: WebGLProgramParametersWithUniforms) {
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", `#include <common>\n${CAPSULE_PARS}`)
    .replace("#include <begin_vertex>", CAPSULE);
}

export type CapsuleMaterials = {
  material: MeshStandardMaterial;
  /** Shadow pass twin: without it every bone would cast a unit sphere. */
  depth: MeshDepthMaterial;
  dispose: () => void;
};

export function createCapsuleMaterials(base: MeshStandardMaterial): CapsuleMaterials {
  const material = base.clone();
  material.name = `${base.name}-capsules`;
  material.onBeforeCompile = patchCapsule;
  material.customProgramCacheKey = () => "studio-capsules";
  const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  depth.onBeforeCompile = patchCapsule;
  depth.customProgramCacheKey = () => "studio-capsules-depth";
  return {
    material,
    depth,
    dispose() {
      material.dispose();
      depth.dispose();
    },
  };
}

const xAxis = new Vector3();
const yAxis = new Vector3();
const zAxis = new Vector3();
const scale = new Vector3();
const matrix = new Matrix4();

/**
 * Lay instance `index` from point A to point B. `side` hints at the local X
 * axis (the width); `width` and `thickness` flatten the cross-section, for
 * palms, wrists and nails.
 */
export function writeCapsule(
  mesh: InstancedMesh,
  shape: Float32Array,
  index: number,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  startRadius: number,
  endRadius: number,
  sideX: number,
  sideY: number,
  sideZ: number,
  width = 1,
  thickness = 1,
): void {
  yAxis.set(bx - ax, by - ay, bz - az);
  const length = yAxis.length();
  if (length > 1e-7) yAxis.multiplyScalar(1 / length);
  else yAxis.set(0, 1, 0);
  xAxis.set(sideX, sideY, sideZ);
  xAxis.addScaledVector(yAxis, -xAxis.dot(yAxis));
  if (xAxis.lengthSq() < 1e-10) {
    // The hint runs along the bone: fall back to any perpendicular.
    xAxis.set(Math.abs(yAxis.x) < 0.9 ? 1 : 0, 0, Math.abs(yAxis.x) < 0.9 ? 0 : 1);
    xAxis.addScaledVector(yAxis, -xAxis.dot(yAxis));
  }
  xAxis.normalize();
  zAxis.crossVectors(xAxis, yAxis);
  matrix
    .makeBasis(xAxis, yAxis, zAxis)
    .scale(scale.set(startRadius * width, startRadius, startRadius * thickness))
    .setPosition(ax, ay, az);
  mesh.setMatrixAt(index, matrix);
  shape[index * 2] = endRadius / startRadius;
  shape[index * 2 + 1] = length / startRadius;
}

/** Place a plain (unstretched) instance at A with its +Y towards B. */
export function writeAligned(
  mesh: InstancedMesh,
  index: number,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
): void {
  yAxis.set(bx - ax, by - ay, bz - az).normalize();
  xAxis.set(Math.abs(yAxis.x) < 0.9 ? 1 : 0, 0, Math.abs(yAxis.x) < 0.9 ? 0 : 1);
  xAxis.addScaledVector(yAxis, -xAxis.dot(yAxis)).normalize();
  zAxis.crossVectors(xAxis, yAxis);
  matrix.makeBasis(xAxis, yAxis, zAxis).setPosition(ax, ay, az);
  mesh.setMatrixAt(index, matrix);
}
