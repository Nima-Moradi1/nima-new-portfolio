/**
 * Mesh building blocks for the character: a sampled grid surface (every
 * organic part is one: head, hair shell, lids, torso, limbs) and an indexed
 * merge. The shared `mergeParts` de-indexes its input, which is fine for
 * boxes but would triple the vertex count of these smooth, dense surfaces.
 */

import { BufferAttribute, BufferGeometry, Color } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { PALETTES } from "../palette";

export type Vertex = {
  x: number;
  y: number;
  z: number;
  /** Vertex colour (linear); multiplies the material colour. */
  r: number;
  g: number;
  b: number;
  u: number;
  v: number;
  /** A cell is emitted when at least one of its corners is kept. */
  keep: boolean;
};

export type GridOptions = {
  /** Vertices per row and number of rows. */
  columns: number;
  rows: number;
  /** Join the last column to the first: a tube or a closed ring. */
  closed?: boolean;
  /** A point inside the shape; faces are wound to look away from it. */
  inside: readonly [number, number, number];
};

const vertex: Vertex = { x: 0, y: 0, z: 0, r: 1, g: 1, b: 1, u: 0, v: 0, keep: true };

/**
 * Sample `columns x rows` vertices and connect neighbours into quads.
 * `sample` writes one vertex; colour defaults to white, uv to 0 and `keep`
 * to true before every call.
 */
export function buildGrid(
  { columns, rows, closed = false, inside }: GridOptions,
  sample: (column: number, row: number, out: Vertex) => void,
): BufferGeometry {
  const count = columns * rows;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const uvs = new Float32Array(count * 2);
  const kept = new Uint8Array(count);
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < columns; col++) {
      vertex.r = vertex.g = vertex.b = 1;
      vertex.u = vertex.v = 0;
      vertex.keep = true;
      sample(col, row, vertex);
      const i = row * columns + col;
      positions[i * 3] = vertex.x;
      positions[i * 3 + 1] = vertex.y;
      positions[i * 3 + 2] = vertex.z;
      colors[i * 3] = vertex.r;
      colors[i * 3 + 1] = vertex.g;
      colors[i * 3 + 2] = vertex.b;
      uvs[i * 2] = vertex.u;
      uvs[i * 2 + 1] = vertex.v;
      kept[i] = vertex.keep ? 1 : 0;
    }
  }

  const index: number[] = [];
  const cellColumns = closed ? columns : columns - 1;
  let facing = 0;
  for (let row = 0; row < rows - 1; row++) {
    for (let col = 0; col < cellColumns; col++) {
      const a = row * columns + col;
      const b = row * columns + ((col + 1) % columns);
      const c = a + columns;
      const d = b + columns;
      if (!(kept[a] || kept[b] || kept[c] || kept[d])) continue;
      index.push(a, b, c, b, d, c);
      facing += outwardness(positions, a, b, c, inside);
    }
  }
  if (facing < 0) {
    for (let i = 0; i < index.length; i += 3) {
      const swap = index[i + 1]!;
      index[i + 1] = index[i + 2]!;
      index[i + 2] = swap;
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  geometry.setAttribute("color", new BufferAttribute(colors, 3));
  geometry.setAttribute("uv", new BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** Signed volume term: positive when triangle abc faces away from `inside`. */
function outwardness(
  p: Float32Array,
  a: number,
  b: number,
  c: number,
  inside: readonly [number, number, number],
): number {
  const ax = p[a * 3]!;
  const ay = p[a * 3 + 1]!;
  const az = p[a * 3 + 2]!;
  const ux = p[b * 3]! - ax;
  const uy = p[b * 3 + 1]! - ay;
  const uz = p[b * 3 + 2]! - az;
  const vx = p[c * 3]! - ax;
  const vy = p[c * 3 + 1]! - ay;
  const vz = p[c * 3 + 2]! - az;
  return (
    (uy * vz - uz * vy) * (ax - inside[0]) +
    (uz * vx - ux * vz) * (ay - inside[1]) +
    (ux * vy - uy * vx) * (az - inside[2])
  );
}

/** Merge indexed parts into one indexed geometry and dispose the inputs. */
export function mergeSurfaces(parts: BufferGeometry[]): BufferGeometry {
  const merged = mergeGeometries(parts, false);
  for (const part of parts) part.dispose();
  if (!merged) throw new Error("Character parts cannot merge");
  return merged;
}

/** Grid resolution for a quality tier: `detail` is 0.5, 0.75 or 1. */
export function segments(full: number, detail: number, minimum = 4): number {
  return Math.max(minimum, Math.round(full * detail));
}

/* ------------------------------------------------------------------ */
/* Colour                                                             */
/* ------------------------------------------------------------------ */

const natural = PALETTES.light.colors;

/** The character's natural colours in linear RGB (same in both themes). */
export const TONE = {
  skin: new Color(natural.skin),
  skinShade: new Color(natural.skinShade),
  lip: new Color(natural.lip),
  hair: new Color(natural.hair),
  eyeWhite: new Color(natural.eyeWhite),
  iris: new Color(natural.iris),
  shirt: new Color(natural.shirt),
  shirtPrint: new Color(natural.shirtPrint),
  trousers: new Color(natural.trousers),
  shoe: new Color(natural.shoe),
} as const;

/**
 * Vertex colours multiply the material colour. To show `target` on a
 * material tinted `base`, the vertex needs `target / base`; `amount` blends
 * from "unchanged" (white) towards that. Writes into `out`.
 */
export function tint(out: Vertex, target: Color, base: Color, amount: number): void {
  out.r *= 1 + (target.r / base.r - 1) * amount;
  out.g *= 1 + (target.g / base.g - 1) * amount;
  out.b *= 1 + (target.b / base.b - 1) * amount;
}

/** Scale a vertex colour, for soft occlusion. */
export function shade(out: Vertex, factor: number): void {
  out.r *= factor;
  out.g *= factor;
  out.b *= factor;
}
