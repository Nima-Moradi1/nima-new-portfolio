/**
 * Geometry of the low-profile keyboard: one keycap that every key instances,
 * the aluminium tray it sits in, and the two glow planes of the backlight.
 *
 * All of it is in keyboard-local metres (see key-layout.ts): the origin is
 * the centre of the footprint on the desk, +z points at the typist.
 */

import {
  BufferAttribute,
  BufferGeometry,
  ExtrudeGeometry,
  Path,
  Shape,
} from "three";
import { atlasCell, keyTone } from "./keyboard-atlas";
import { mergeParts, slabPart } from "./geometry";
import { KEYS, KEY_COUNT } from "./key-layout";
import { KEYBOARD } from "./layout";

const [CASE_WIDTH, CASE_DEPTH] = KEYBOARD.caseSize;

/** Footprint of a 1u cap; wider keys stretch it in the vertex shader. */
export const CAP_WIDTH = KEYBOARD.pitch - KEYBOARD.gap;
export const CAP_DEPTH = KEYBOARD.pitch - KEYBOARD.gap;
/** Floor of the tray the caps rise from. */
export const DECK_Y = KEYBOARD.caseHeight - 0.0012;
/** The skirt ends just inside the deck, so no cap ever floats. */
export const CAP_HEIGHT = KEYBOARD.keyTopY - DECK_Y + 0.0004;

const CASE_CORNER = 0.0095;
const RIM_WIDTH = 0.0046;
/** The rim is taller at the back: that is the wedge. */
const RIM_REAR_Y = 0.0118;
const RIM_FRONT_Y = 0.0092;
const RIM_BEVEL = 0.0007;

/** How far the glow reaches past the case on the desk mat. */
export const HALO_MARGIN = 0.05;
/** Just above the baked contact-shadow plane, which lies on the mat. */
const HALO_Y = 0.0042;

function roundedRect(path: Path, halfWidth: number, halfDepth: number, radius: number) {
  const w = halfWidth;
  const d = halfDepth;
  const r = Math.min(radius, w, d);
  path.moveTo(-w + r, -d);
  path.lineTo(w - r, -d);
  path.quadraticCurveTo(w, -d, w, -d + r);
  path.lineTo(w, d - r);
  path.quadraticCurveTo(w, d, w - r, d);
  path.lineTo(-w + r, d);
  path.quadraticCurveTo(-w, d, -w, d - r);
  path.lineTo(-w, -d + r);
  path.quadraticCurveTo(-w, -d, -w + r, -d);
  return path;
}

/**
 * One 1u keycap, centred on the origin with its top at CAP_HEIGHT / 2.
 * `aStretch` holds the sign of each vertex in X and Z: the shader moves the
 * vertex outwards by the instance's extra half size, so a wide key keeps the
 * same corner radius and bevel as a letter key instead of being scaled.
 */
export function buildCapGeometry(): BufferGeometry {
  const geometry = slabPart(CAP_WIDTH, CAP_DEPTH, CAP_HEIGHT, 0.0019, 0.0006);
  const positions = geometry.getAttribute("position");
  const stretch = new Float32Array(positions.count * 2);
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const z = positions.getZ(i);
    stretch[i * 2] = Math.sign(x);
    stretch[i * 2 + 1] = Math.sign(z);
    // Low-profile caps lean in a little towards the top.
    if (positions.getY(i) > 0) positions.setXYZ(i, x * 0.965, positions.getY(i), z * 0.965);
  }
  geometry.setAttribute("aStretch", new BufferAttribute(stretch, 2));
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Per-instance data of the caps, in `KEYS` order: extra half width and depth
 * over a 1u cap, then the UV of the key's atlas cell; and the cap tone.
 */
export function buildKeyAttributes(): { key: Float32Array; tone: Float32Array } {
  const key = new Float32Array(KEY_COUNT * 4);
  const tone = new Float32Array(KEY_COUNT);
  for (const def of KEYS) {
    const [u, v] = atlasCell(def.index);
    key[def.index * 4] = (def.width - CAP_WIDTH) / 2;
    key[def.index * 4 + 1] = (def.depth - CAP_DEPTH) / 2;
    key[def.index * 4 + 2] = u;
    key[def.index * 4 + 3] = v;
    tone[def.index] = keyTone(def);
  }
  return { key, tone };
}

/** The tray: a rounded base with a raised rim that slopes down to the front. */
export function buildCaseGeometry(): BufferGeometry {
  const base = slabPart(CASE_WIDTH, CASE_DEPTH, DECK_Y, CASE_CORNER, 0.0012);
  base.translate(0, DECK_Y / 2, 0);

  const outline = new Shape();
  roundedRect(
    outline,
    CASE_WIDTH / 2 - RIM_BEVEL,
    CASE_DEPTH / 2 - RIM_BEVEL,
    CASE_CORNER,
  );
  outline.holes.push(
    roundedRect(
      new Path(),
      CASE_WIDTH / 2 - RIM_WIDTH,
      CASE_DEPTH / 2 - RIM_WIDTH,
      CASE_CORNER - RIM_WIDTH * 0.7,
    ),
  );
  const rimBase = DECK_Y - 0.0015;
  const rim = new ExtrudeGeometry(outline, {
    depth: RIM_REAR_Y - rimBase - RIM_BEVEL * 2,
    bevelEnabled: true,
    bevelThickness: RIM_BEVEL,
    bevelSize: RIM_BEVEL,
    bevelSegments: 2,
    curveSegments: 8,
  });
  rim.rotateX(-Math.PI / 2);
  rim.translate(0, rimBase + RIM_BEVEL, 0);
  const positions = rim.getAttribute("position");
  const frontRatio = (RIM_FRONT_Y - rimBase) / (RIM_REAR_Y - rimBase);
  for (let i = 0; i < positions.count; i++) {
    const towardsFront = positions.getZ(i) / CASE_DEPTH + 0.5;
    const scale = 1 + (frontRatio - 1) * towardsFront;
    positions.setY(i, rimBase + (positions.getY(i) - rimBase) * scale);
  }
  rim.computeVertexNormals();
  return mergeParts([base, rim]);
}

type Quad = {
  y: number;
  halfWidth: number;
  halfDepth: number;
  /** UV rectangle: the whole texture, or its bright centre only. */
  uv: readonly [number, number, number, number];
  level: number;
};

function pushQuad(quad: Quad, positions: number[], uvs: number[], colors: number[]) {
  const { y, halfWidth: w, halfDepth: d, uv, level } = quad;
  const corners = [
    [-w, d, uv[0], uv[3]],
    [w, d, uv[2], uv[3]],
    [w, -d, uv[2], uv[1]],
    [-w, d, uv[0], uv[3]],
    [w, -d, uv[2], uv[1]],
    [-w, -d, uv[0], uv[1]],
  ] as const;
  for (const [x, z, u, v] of corners) {
    positions.push(x, y, z);
    uvs.push(u, v);
    colors.push(level, level, level);
  }
}

/**
 * The backlight, drawn additively in one call: a plane on the deck that
 * shows between the caps, and a soft halo on the mat around the case.
 */
export function buildGlowGeometry(): BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  pushQuad(
    {
      y: DECK_Y + 0.0002,
      halfWidth: CASE_WIDTH / 2 - RIM_WIDTH,
      halfDepth: CASE_DEPTH / 2 - RIM_WIDTH,
      uv: [0.5, 0.5, 0.5, 0.5],
      level: 1,
    },
    positions,
    uvs,
    colors,
  );
  pushQuad(
    {
      y: HALO_Y,
      halfWidth: CASE_WIDTH / 2 + HALO_MARGIN,
      halfDepth: CASE_DEPTH / 2 + HALO_MARGIN,
      uv: [0, 0, 1, 1],
      level: 0.45,
    },
    positions,
    uvs,
    colors,
  );
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("uv", new BufferAttribute(new Float32Array(uvs), 2));
  geometry.setAttribute("color", new BufferAttribute(new Float32Array(colors), 3));
  return geometry;
}

/**
 * Brightness of the halo at a point of its plane, 0..1: full under the case,
 * fading to nothing at HALO_MARGIN from its rounded outline.
 */
export function haloFalloff(x: number, z: number): number {
  const qx = Math.abs(x) - (CASE_WIDTH / 2 - CASE_CORNER);
  const qz = Math.abs(z) - (CASE_DEPTH / 2 - CASE_CORNER);
  const outside = Math.hypot(Math.max(qx, 0), Math.max(qz, 0));
  const distance = outside + Math.min(Math.max(qx, qz), 0) - CASE_CORNER;
  if (distance <= 0) return 1;
  const fade = Math.max(0, 1 - distance / HALO_MARGIN);
  return fade * fade * fade;
}

export const HALO_SIZE: readonly [number, number] = [
  CASE_WIDTH + HALO_MARGIN * 2,
  CASE_DEPTH + HALO_MARGIN * 2,
];
