/**
 * The T-shirt: torso, shoulders, ribbed crew-neck collar and the small
 * chest print, as one indexed mesh for the `shirt` material.
 *
 * The torso is a stack of horizontal cross-sections, typed row by row like
 * the head. Coordinates are relative to CHARACTER.pelvis (x to his right,
 * y up, z towards his back), so the mesh can breathe by scaling about the
 * hips. He faces -z. The sections widen into rounded shoulders that end
 * just outside the shoulder anchors of layout.ts, like the body of a
 * T-shirt whose sleeves start there: the arms module attaches its sleeves
 * at the anchors, and the joint stays hidden from every orbit angle.
 */

import type { BufferGeometry } from "three";
import { CHARACTER } from "../layout";
import { lerp, smoothstep } from "../math";
import { bell, createCurve } from "./curve";
import {
  buildGrid,
  mergeSurfaces,
  segments,
  shade,
  tint,
  TONE,
} from "./surface";

const [, PELVIS_Y, PELVIS_Z] = CHARACTER.pelvis;

/**
 * World height, half width, depth in front of and behind the section
 * centre, world z of that centre, and the super-ellipse power. The last
 * rows turn inwards and down again: the collar band and the funnel that
 * closes the neck opening around the neck.
 */
const ROWS: readonly (readonly number[])[] = [
  [0.476, 0.15, 0.1, 0.105, 0.676, 2.6], // tucked under the hem
  [0.484, 0.173, 0.118, 0.12, 0.676, 2.6], // hem, just above the cushion
  [0.56, 0.177, 0.124, 0.122, 0.674, 2.6],
  [0.64, 0.173, 0.128, 0.114, 0.668, 2.5], // belly
  [0.74, 0.168, 0.12, 0.108, 0.658, 2.4], // waist
  [0.84, 0.174, 0.118, 0.112, 0.645, 2.4],
  [0.93, 0.184, 0.123, 0.118, 0.636, 2.4], // chest
  [1.0, 0.195, 0.117, 0.12, 0.632, 2.3],
  [1.035, 0.221, 0.106, 0.114, 0.631, 2.15], // underside of the sleeve
  [1.06, 0.236, 0.094, 0.106, 0.63, 2.1], // level of the shoulder joints
  [1.08, 0.235, 0.082, 0.096, 0.629, 2.05],
  [1.094, 0.218, 0.072, 0.087, 0.628, 2],
  [1.104, 0.184, 0.066, 0.08, 0.627, 2], // top of the shoulder
  [1.114, 0.13, 0.063, 0.073, 0.626, 2],
  [1.121, 0.076, 0.064, 0.07, 0.626, 2], // collar seam
  [1.127, 0.0725, 0.0655, 0.0705, 0.626, 2], // collar band
  [1.1305, 0.0675, 0.0615, 0.0665, 0.626, 2],
  [1.126, 0.062, 0.057, 0.062, 0.626, 2],
  [1.108, 0.05, 0.047, 0.052, 0.626, 2], // into the neck
];

/** Rows of the table above that the code refers to. */
const SHOULDER_ROW = 11;
const SEAM_ROW = 14;
const BAND_TOP_ROW = 16;
const KNOTS = ROWS.map((_, index) => index / (ROWS.length - 1));
const column = (index: number) =>
  createCurve(
    KNOTS,
    ROWS.map((row) => row[index]!),
  );

const heightAt = column(0);
const halfWidthAt = column(1);
const frontAt = column(2);
const backAt = column(3);
const centreAt = column(4);
const powerAt = column(5);

const SEAM_T = KNOTS[SEAM_ROW]!;

/**
 * A crew neck sits lower on the chest than on the nape. Sections near the
 * collar are sheared by this much: down at the front, up at the back.
 */
function collarDrop(t: number, forwards: number): number {
  const amount = 0.022 * smoothstep(KNOTS[SHOULDER_ROW]!, SEAM_T, t);
  return -amount * (forwards > 0 ? forwards : 0.5 * forwards);
}

/** Soft folds where a seated shirt bunches at the waist. */
function folds(y: number, angle: number): number {
  return (
    0.016 *
    Math.sin(y * 78 + 1.3 * Math.sin(angle * 3)) *
    bell(y - 0.67, 0.065)
  );
}

function buildBody(detail: number): BufferGeometry {
  const columns = segments(72, detail, 32);
  const rows = segments(96, detail, 48);
  return buildGrid(
    { columns, rows, closed: true, inside: [0, 0.3, 0] },
    (col, row, out) => {
      const t = row / (rows - 1);
      // 0 is the middle of his chest, PI the middle of his back.
      const angle = (col / columns) * Math.PI * 2;
      const forwards = Math.cos(angle);
      const sine = Math.sin(angle);
      const y = heightAt(t);
      const power = powerAt(t);
      const depth = forwards >= 0 ? frontAt(t) : backAt(t);
      const halfWidth = halfWidthAt(t);
      const radius =
        Math.pow(
          Math.pow(Math.abs(sine) / halfWidth, power) +
            Math.pow(Math.abs(forwards) / depth, power),
          -1 / power,
        ) *
        (1 + folds(y, angle));
      out.x = radius * sine;
      out.y = y + collarDrop(t, forwards) - PELVIS_Y;
      out.z = centreAt(t) - radius * forwards - PELVIS_Z;
      // A seam line under the collar band, dark inside the neck opening.
      const seam = bell(t - SEAM_T, 0.006);
      const inside = smoothstep(KNOTS[BAND_TOP_ROW]!, 1, t);
      shade(out, (1 - 0.16 * seam) * (1 - 0.5 * inside));
      // Occlusion under the bunched waist and where the lap meets the hem.
      shade(out, 0.88 + 0.12 * smoothstep(0.48, 0.6, y));
    },
  );
}

/** Row parameter of a world height below the collar (monotone there). */
function rowOfHeight(y: number): number {
  let low = 0;
  let high = SEAM_T;
  for (let step = 0; step < 24; step++) {
    const middle = (low + high) / 2;
    if (heightAt(middle) < y) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}

/** z (relative to the pelvis) of the shirt front at a point of the chest. */
export function chestFront(x: number, y: number): number {
  const t = rowOfHeight(y);
  const power = powerAt(t);
  const q = Math.min(1, Math.abs(x) / halfWidthAt(t));
  return (
    centreAt(t) - frontAt(t) * Math.pow(1 - Math.pow(q, power), 1 / power) - PELVIS_Z
  );
}

/** The chest print: a small dark panel with a pale ridge line across it. */
export const PRINT = { y: 0.935, width: 0.066, height: 0.05, corner: 0.007 } as const;
const PRINT_STAND = 0.0012;

/** 0..1 ink cover of the print at an offset from its centre, in metres. */
export function printInk(dx: number, dy: number): number {
  const ex = Math.abs(dx) - (PRINT.width / 2 - PRINT.corner);
  const ey = Math.abs(dy) - (PRINT.height / 2 - PRINT.corner);
  const outside = Math.hypot(Math.max(ex, 0), Math.max(ey, 0)) - PRINT.corner;
  if (outside > 0) return 0;
  // Two peaks in the negative space, like a horizon on a poster.
  const ridge = -0.006 + 0.014 * Math.abs(Math.sin(dx * 95 + 0.5)) - 0.1 * dx;
  const line = bell(dy - ridge, 0.0022);
  const sun = bell(Math.hypot(dx - 0.016, dy - 0.014), 0.0038);
  return 1 - 0.75 * Math.max(line, sun);
}

function buildPrint(detail: number): BufferGeometry {
  const columns = segments(40, detail, 20);
  const rows = segments(30, detail, 15);
  return buildGrid(
    { columns, rows, inside: [0, PRINT.y - PELVIS_Y, 0] },
    (col, row, out) => {
      const dx = lerp(-0.5, 0.5, col / (columns - 1)) * (PRINT.width + 0.006);
      const dy = lerp(-0.5, 0.5, row / (rows - 1)) * (PRINT.height + 0.006);
      const ink = printInk(dx, dy);
      out.x = dx;
      out.y = PRINT.y + dy - PELVIS_Y;
      out.z = chestFront(dx, PRINT.y + dy) - PRINT_STAND;
      out.keep = ink > 0;
      tint(out, TONE.shirtPrint, TONE.shirt, ink);
    },
  );
}

/**
 * `detail` is the tier's 0.5 / 0.75 / 1 scale. The geometry is relative to
 * CHARACTER.pelvis: place the mesh there.
 */
export function buildShirt(detail: number): BufferGeometry {
  return mergeSurfaces([buildBody(detail), buildPrint(detail)]);
}
