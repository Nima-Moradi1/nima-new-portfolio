/**
 * The seated lower body in world space: trousers (hips and both legs as
 * swept, tapering tubes with a real knee bend) and the shoes with a sock
 * showing under each hem.
 *
 * The thighs rest on SEAT (a few millimetres into the cushion, which is
 * what a cushion does), the knees are under the desk and the soles stand
 * on the rug.
 */

import { CatmullRomCurve3, Vector3, type BufferGeometry } from "three";
import { CHARACTER, PROPS, SEAT } from "../layout";
import { lerp, smoothstep } from "../math";
import { createCurve } from "./curve";
import {
  buildGrid,
  mergeSurfaces,
  segments,
  shade,
  tint,
  TONE,
} from "./surface";

const CENTRE_X = CHARACTER.pelvis[0];
const SEAT_TOP = SEAT.position[1];
/** The rug is a slab centred on PROPS.rug; the soles stand on its top. */
const GROUND = PROPS.rug[1] * 2;
/** How far a thigh sinks into the cushion. */
const SINK = 0.005;

/**
 * Centre line of the right leg from inside the hip to the trouser hem:
 * offset from the body's centre line, world height, world z, half width and
 * half thickness of the trouser leg. Over the seat the height is replaced
 * by `restingHeight`, so the thigh always lies on the cushion.
 */
const LEG: readonly (readonly number[])[] = [
  [0.078, 0.555, 0.735, 0.078, 0.078],
  [0.088, 0.548, 0.6, 0.079, 0.078],
  [0.102, 0.542, 0.47, 0.079, 0.074],
  [0.113, 0.534, 0.35, 0.074, 0.068],
  [0.118, 0.52, 0.262, 0.066, 0.062], // top of the knee
  [0.12, 0.468, 0.212, 0.062, 0.06], // the bend
  [0.121, 0.38, 0.214, 0.06, 0.06],
  [0.123, 0.24, 0.232, 0.056, 0.056],
  [0.125, 0.108, 0.25, 0.054, 0.055], // hem
];

const LEG_KNOTS = LEG.map((_, index) => index / (LEG.length - 1));
const halfWidthAt = createCurve(LEG_KNOTS, LEG.map((knot) => knot[3]!));
const halfThicknessAt = createCurve(LEG_KNOTS, LEG.map((knot) => knot[4]!));

/** Height of the leg's centre line so the thigh lies on the seat. */
function restingHeight(knot: readonly number[]): number {
  const onSeat = smoothstep(0.3, 0.45, knot[2]!);
  return lerp(knot[1]!, SEAT_TOP - SINK + knot[4]!, onSeat);
}

export const ANKLE = {
  x: LEG[LEG.length - 1]![0]!,
  y: LEG[LEG.length - 1]![1]!,
  z: LEG[LEG.length - 1]![2]!,
} as const;

function buildLeg(side: 1 | -1, detail: number): BufferGeometry {
  const path = new CatmullRomCurve3(
    LEG.map(
      (knot) => new Vector3(CENTRE_X + side * knot[0]!, restingHeight(knot), knot[2]!),
    ),
    false,
    "centripetal",
  );
  const columns = segments(20, detail, 10);
  const rows = segments(44, detail, 22);
  const centre = new Vector3();
  const tangent = new Vector3();
  const across = new Vector3();
  const normal = new Vector3();
  const knee = path.getPoint(0.5);
  return buildGrid(
    { columns, rows: rows + 1, closed: true, inside: [knee.x, knee.y, knee.z] },
    (col, row, out) => {
      // The extra last ring closes the hem so nobody looks up a trouser leg.
      const closing = row === rows;
      const t = Math.min(1, row / (rows - 1));
      path.getPoint(t, centre);
      path.getTangent(t, tangent);
      // The leg bends in a vertical plane, so "across" is always sideways.
      across.set(1, 0, 0).addScaledVector(tangent, -tangent.x).normalize();
      normal.crossVectors(tangent, across);
      const angle = (col / columns) * Math.PI * 2;
      const scale = closing ? 0.02 : 1;
      const a = halfWidthAt(t) * Math.cos(angle) * scale;
      const b = halfThicknessAt(t) * Math.sin(angle) * scale;
      out.x = centre.x + across.x * a + normal.x * b;
      out.y = centre.y + across.y * a + normal.y * b;
      out.z = centre.z + across.z * a + normal.z * b;
      // The closing ring is the shadowed inside of the hem.
      shade(out, closing ? 0.4 : 1);
    },
  );
}

/**
 * Hips and seat of the trousers. They stay well inside the shirt, which
 * hangs down to the cushion: two surfaces that nearly coincide would cut
 * through each other in ragged patches.
 */
const HIPS = { y: 0.555, z: 0.688, x: 0.16, height: 0.094, depth: 0.098 } as const;

function buildHips(detail: number): BufferGeometry {
  const columns = segments(24, detail, 12);
  const rows = segments(14, detail, 8);
  return buildGrid(
    { columns, rows, closed: true, inside: [CENTRE_X, HIPS.y, HIPS.z] },
    (col, row, out) => {
      const polar = (row / (rows - 1)) * Math.PI;
      const around = (col / columns) * Math.PI * 2;
      out.x = CENTRE_X + HIPS.x * Math.sin(polar) * Math.cos(around);
      out.y = HIPS.y + HIPS.height * Math.cos(polar);
      out.z = HIPS.z + HIPS.depth * Math.sin(polar) * Math.sin(around);
    },
  );
}

export function buildTrousers(detail: number): BufferGeometry {
  return mergeSurfaces([
    buildHips(detail),
    buildLeg(1, detail),
    buildLeg(-1, detail),
  ]);
}

/* ------------------------------------------------------------------ */
/* Shoes                                                              */
/* ------------------------------------------------------------------ */

/**
 * A low sneaker as cross-sections from the heel to the toe: distance from
 * the back of the heel, half width, height of the upper above the ground.
 */
const SHOE: readonly (readonly number[])[] = [
  [0, 0.001, 0.034], // the heel closes in a vertical seam
  [0.005, 0.028, 0.062],
  [0.022, 0.04, 0.082],
  [0.055, 0.045, 0.09], // collar, around the ankle
  [0.095, 0.047, 0.084], // tongue
  [0.15, 0.049, 0.064],
  [0.205, 0.05, 0.05], // ball of the foot
  [0.248, 0.044, 0.042],
  [0.27, 0.028, 0.034],
  [0.278, 0.001, 0.022], // toe
];

const SHOE_KNOTS = SHOE.map((_, index) => index / (SHOE.length - 1));
const shoeAlong = createCurve(SHOE_KNOTS, SHOE.map((row) => row[0]!));
const shoeHalfWidth = createCurve(SHOE_KNOTS, SHOE.map((row) => row[1]!));
const shoeHeight = createCurve(SHOE_KNOTS, SHOE.map((row) => row[2]!));

export const SOLE = { height: 0.024, lip: 0.0025 } as const;
/** The ankle is this far in front of the back of the heel. */
const ANKLE_ALONG = 0.058;
/** Feet turn out a little; nobody sits with them parallel. */
const SPLAY = 0.16;
const SHOE_POWER = 3;

function buildShoe(side: 1 | -1, detail: number): BufferGeometry {
  const columns = segments(22, detail, 12);
  const rows = segments(30, detail, 16);
  const cosine = Math.cos(SPLAY);
  const sine = Math.sin(SPLAY) * side;
  const ankleX = CENTRE_X + side * ANKLE.x;
  return buildGrid(
    { columns, rows, closed: true, inside: [ankleX, GROUND + 0.03, ANKLE.z - 0.08] },
    (col, row, out) => {
      const t = row / (rows - 1);
      const angle = (col / columns) * Math.PI * 2;
      const height = shoeHeight(t);
      const boxX =
        Math.sign(Math.cos(angle)) * Math.pow(Math.abs(Math.cos(angle)), 2 / SHOE_POWER);
      const boxY =
        Math.sign(Math.sin(angle)) * Math.pow(Math.abs(Math.sin(angle)), 2 / SHOE_POWER);
      const y = (height / 2) * (1 + boxY);
      const sole = 1 - smoothstep(SOLE.height - 0.003, SOLE.height + 0.001, y);
      const x = (shoeHalfWidth(t) + SOLE.lip * sole) * boxX;
      // Local frame: the toe points at -z; then turn the foot out.
      const z = -(shoeAlong(t) - ANKLE_ALONG);
      out.x = ankleX + x * cosine + z * sine;
      out.y = GROUND + y;
      out.z = ANKLE.z + z * cosine - x * sine;
      shade(out, 1 - 0.2 * sole);
    },
  );
}

/** The sock between the hem and the collar of the shoe. */
function buildSock(side: 1 | -1, detail: number): BufferGeometry {
  const columns = segments(16, detail, 10);
  const rows = 4;
  const ankleX = CENTRE_X + side * ANKLE.x;
  return buildGrid(
    { columns, rows, closed: true, inside: [ankleX, 0.1, ANKLE.z] },
    (col, row, out) => {
      const angle = (col / columns) * Math.PI * 2;
      out.x = ankleX + 0.038 * Math.cos(angle);
      out.y = lerp(GROUND + 0.05, ANKLE.y + 0.03, row / (rows - 1));
      out.z = ANKLE.z + 0.042 * Math.sin(angle);
      tint(out, TONE.trousers, TONE.shoe, 0.55);
    },
  );
}

export function buildShoes(detail: number): BufferGeometry {
  return mergeSurfaces([
    buildShoe(1, detail),
    buildShoe(-1, detail),
    buildSock(1, detail),
    buildSock(-1, detail),
  ]);
}
