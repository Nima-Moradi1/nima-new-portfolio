/**
 * Everything on the head that is hair, as one indexed mesh: the scalp hair,
 * the beard with its moustache, and the eyebrows.
 *
 * Each part is the skin surface pushed out by the length field of
 * head-hair.ts. Vertices where the field says "no hair" stay just under the
 * skin and only the cells that touch real hair are emitted, so every edge
 * (the hairline, the cheek line of the beard) is the clean curve where a
 * shell dives into the skin. Head space as in head-skin.ts.
 */

import type { BufferGeometry } from "three";
import { lerp } from "../math";
import { faceDepth, skinPoint, type SkinPoint } from "./head-features";
import {
  BROW,
  beardAt,
  browCover,
  createHairSample,
  hairAt,
  type HairSample,
} from "./head-hair";
import { rowOf } from "./head-profile";
import { faceAngle, writeFace } from "./head-skin";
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
/** Vertices without hair wait this far under the skin. */
const SUNK = 0.0006;
/** Semi-axes of the ellipsoid whose normals say which way hair grows. */
const SKULL = { x: 0.078, y: 0.112, f: 0.098, centreF: -0.006 } as const;
/** How much of the lift of the swept-back top goes straight up. */
const LIFT = 0.6;

const point: SkinPoint = { x: 0, y: 0, f: 0 };
const sample = createHairSample();

/** Push a skin point out along the growth direction by the sampled length. */
function grow(out: Vertex, skin: SkinPoint, hair: HairSample): void {
  let nx = skin.x / (SKULL.x * SKULL.x);
  let ny = skin.y / (SKULL.y * SKULL.y);
  let nf = (skin.f - SKULL.centreF) / (SKULL.f * SKULL.f);
  let length = Math.hypot(nx, ny, nf) || 1;
  nx /= length;
  ny = lerp(ny / length, 1, hair.lift * LIFT);
  nf /= length;
  length = Math.hypot(nx, ny, nf) || 1;
  const reach = Math.max(hair.length, -SUNK) / length;
  writeFace(out, skin.x + nx * reach, skin.y + ny * reach, skin.f + nf * reach);
  out.keep = hair.length > 0;
}

/** Lowest point of the scalp hair is the nape; no row is needed below it. */
const SCALP_END = -0.07;

function buildScalp(detail: number): BufferGeometry {
  const columns = segments(144, detail, 48);
  const rows = segments(76, detail, 28);
  const end = rowOf(SCALP_END);
  return buildGrid(
    { columns, rows, closed: true, inside: HEAD_INSIDE },
    (column, row, out) => {
      skinPoint((row / (rows - 1)) * end, faceAngle(column / columns), point);
      hairAt(point.x, point.y, point.f, sample);
      grow(out, point, sample);
      // Comb marks on the top; a fade lets the scalp show through the sides.
      // Both stay subtle: under the warm lamp stronger marks read as blond
      // streaks, and his hair is plainly dark, short sides included.
      shade(out, 1 + 0.2 * sample.strand);
      tint(out, TONE.skin, TONE.hair, 0.3 * (1 - sample.density));
    },
  );
}

/** The beard never reaches behind the angle of the jaw. */
const BEARD_SPAN = 0.4;
const BEARD_START = -0.02;

function buildBeard(detail: number): BufferGeometry {
  const columns = segments(118, detail, 40);
  const rows = segments(66, detail, 24);
  const start = rowOf(BEARD_START);
  return buildGrid(
    { columns, rows, inside: HEAD_INSIDE },
    (column, row, out) => {
      const u = lerp(-BEARD_SPAN, BEARD_SPAN, column / (columns - 1));
      skinPoint(lerp(start, 1, row / (rows - 1)), faceAngle(u), point);
      beardAt(point.x, point.y, point.f, sample);
      grow(out, point, sample);
      // Per-vertex grain: a trimmed beard is never one flat tone.
      shade(out, 1 + 2.2 * sample.strand);
      tint(
        out,
        TONE.skin,
        TONE.hair,
        0.02 + 0.4 * (1 - Math.min(1, sample.density / 0.8)),
      );
    },
  );
}

const BROW_STAND = 0.0017;

function buildBrow(side: 1 | -1, detail: number): BufferGeometry {
  const columns = segments(40, detail, 16);
  const rows = segments(11, detail, 6);
  return buildGrid(
    { columns, rows, inside: HEAD_INSIDE },
    (column, row, out) => {
      const x = lerp(BROW.inner - 0.004, BROW.outer + 0.003, column / (columns - 1));
      const y = lerp(-0.002, 0.017, row / (rows - 1));
      const cover = browCover(x, y);
      writeFace(out, side * x, y, faceDepth(x, y) + BROW_STAND * cover - SUNK);
      out.keep = cover > 0.03;
      tint(out, TONE.skin, TONE.hair, 0.3 * (1 - cover));
    },
  );
}

/** `detail` is the tier's 0.5 / 0.75 / 1 scale for curved surfaces. */
export function buildHeadHair(detail: number): BufferGeometry {
  return mergeSurfaces([
    buildScalp(detail),
    buildBeard(detail),
    buildBrow(1, detail),
    buildBrow(-1, detail),
  ]);
}
