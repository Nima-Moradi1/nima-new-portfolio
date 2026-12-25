/**
 * Upholstered pads for the chair: one closed, pillow-like solid with a
 * rounded-rectangle outline, soft rolled edges, an optional lengthwise curve
 * (lumbar support, waterfall seat edge), a sideways wrap and stitched seams.
 *
 * A box with bevels reads as a board. A cushion needs thickness that swells
 * in the middle and rolls off towards the rim, so the pad is generated as
 * two height fields (front and back) over one grid that meet at the rim.
 *
 * Local frame: X across, Y along the length (0 .. length), +Z is the front
 * (the side that touches the sitter).
 */

import { BufferAttribute, BufferGeometry } from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type PadSpec = {
  /** Width at y = 0 and, if it tapers, at y = length. */
  width: number;
  widthEnd?: number;
  length: number;
  /** Thickness at the centre. */
  thickness: number;
  /** Corner radius of the outline. */
  corner: number;
  /** Share of the thickness in front of the centre sheet, 0..1. */
  frontShare: number;
  /** Offset of the centre sheet towards the front at v = y / length. */
  curve?: (v: number) => number;
  /** How far the side edges come forward around the sitter. */
  wrap?: number;
  /** Stitched seams across the pad, as positions v in 0..1. */
  seams?: readonly number[];
  /** Interior samples across and along; the rim adds its own. */
  columns: number;
  rows: number;
};

/** Dense samples near both ends, where the edge rolls over. */
const RIM = [0, 0.004, 0.012, 0.03, 0.06];
const SEAM_WIDTH = 0.011;
const SEAM_DEPTH = 0.16;

/** Sorted sample positions in 0..1: rim samples, an even interior, extras. */
export function padSamples(interior: number, extras: readonly number[] = []) {
  const values = new Set<number>();
  for (const edge of RIM) {
    values.add(edge);
    values.add(1 - edge);
  }
  const count = Math.max(2, Math.round(interior));
  for (let i = 0; i <= count; i++) values.add(0.1 + (0.8 * i) / count);
  for (const extra of extras) {
    for (const offset of [-2, -1, 0, 1, 2]) {
      values.add(Math.min(1, Math.max(0, extra + offset * SEAM_WIDTH * 0.7)));
    }
  }
  return [...values].sort((a, b) => a - b);
}

/** Superellipse falloff: 1 in the middle, 0 at |x| = 1, vertical at the rim. */
function roll(x: number, power: number) {
  const distance = Math.min(1, Math.abs(x));
  return Math.pow(1 - Math.pow(distance, power), 1 / power);
}

/** Half width of the rounded-rectangle outline at `v`. */
function halfWidth(spec: PadSpec, v: number) {
  const width = spec.width + ((spec.widthEnd ?? spec.width) - spec.width) * v;
  const radius = Math.min(spec.corner, width / 2, spec.length / 2);
  const fromEnd = Math.min(v, 1 - v) * spec.length;
  const inset = Math.max(0, radius - fromEnd);
  return width / 2 - radius + Math.sqrt(radius * radius - inset * inset);
}

export function buildPad(spec: PadSpec): BufferGeometry {
  const us = padSamples(spec.columns).map((value) => value * 2 - 1);
  const vs = padSamples(spec.rows, spec.seams);
  const perSide = us.length * vs.length;
  const positions = new Float32Array(perSide * 2 * 3);
  const uvs = new Float32Array(perSide * 2 * 2);
  const back = 1 - spec.frontShare;

  vs.forEach((v, row) => {
    const half = halfWidth(spec, v);
    const along = roll(v * 2 - 1, 8);
    let seam = 0;
    for (const position of spec.seams ?? []) {
      const distance = (v - position) / SEAM_WIDTH;
      seam = Math.max(seam, Math.exp(-distance * distance));
    }
    const sheet = spec.curve ? spec.curve(v) : 0;
    us.forEach((u, column) => {
      const thickness = spec.thickness * roll(u, 5) * along;
      const centre = sheet + (spec.wrap ?? 0) * u * u;
      const index = row * us.length + column;
      const x = u * half;
      const y = v * spec.length;
      positions.set(
        [x, y, centre + thickness * spec.frontShare * (1 - SEAM_DEPTH * seam)],
        index * 3,
      );
      positions.set([x, y, centre - thickness * back], (perSide + index) * 3);
      uvs.set([u * 0.5 + 0.5, v], index * 2);
      uvs.set([u * 0.5 + 0.5, v], (perSide + index) * 2);
    });
  });

  const indices: number[] = [];
  for (let row = 0; row < vs.length - 1; row++) {
    for (let column = 0; column < us.length - 1; column++) {
      const a = row * us.length + column;
      const b = a + 1;
      const c = a + us.length + 1;
      const d = a + us.length;
      indices.push(a, b, c, a, c, d);
      indices.push(perSide + a, perSide + c, perSide + b);
      indices.push(perSide + a, perSide + d, perSide + c);
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  // Front and back share the rim, so welding it gives one smooth rolled edge.
  const welded = mergeVertices(geometry, 1e-5);
  geometry.dispose();
  welded.computeVertexNormals();
  return welded;
}
