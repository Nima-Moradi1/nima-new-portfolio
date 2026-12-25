/**
 * Geometry of the task chair, merged into one mesh per material (four draw
 * calls). Everything is in the chair's own frame: the origin is the floor
 * point under the centre of the seat, the chair faces -Z (the desk) and the
 * top of the cushion is at SEAT.height. chair.tsx places it from SEAT.
 *
 * Proportions follow a real mid-size ergonomic chair: 49 cm seat, back pad
 * reclined 11 degrees with a lumbar swell 21 cm above the seat, armrests
 * 22 cm above the seat, a 60 cm five-star base.
 */

import {
  CatmullRomCurve3,
  CylinderGeometry,
  SphereGeometry,
  TubeGeometry,
  Vector3,
  type BufferGeometry,
} from "three";
import { buildPad, type PadSpec } from "./chair-pad";
import { cylinderPart, mergeParts, place, slabPart, tubePart } from "./geometry";
import { PROPS, SEAT, type Vec3 } from "./layout";
import { smoothstep } from "./math";

export type ChairGeometry = {
  fabric: BufferGeometry;
  plastic: BufferGeometry;
  metal: BufferGeometry;
  rubber: BufferGeometry;
  dispose: () => void;
};

const SEAT_TOP = SEAT.height;
/** The casters stand on the rug, whose slab is centred on PROPS.rug. */
const GROUND = PROPS.rug[1] * 2;

const SEAT_PAD = { thickness: 0.085, frontShare: 0.62, length: 0.48 };
const BACK = { y: 0.56, z: 0.2, recline: 0.19 };
const HEADREST = { y: 1.19, z: 0.288, recline: 0.06 };
const ARM_X = 0.282;
const ARM_Z = 0.03;
const SPOKES = 5;
const SPOKE_REACH = 0.3;
const WHEEL_RADIUS = 0.026;

/** Forward swell 21 cm above the seat, fading out towards the shoulders. */
function lumbar(v: number) {
  const offset = (v - 0.2) / 0.17;
  return 0.03 * Math.exp(-offset * offset);
}

/** Stand a pad up as a back rest: front towards -Z, top leaning back. */
function upright(pad: BufferGeometry, recline: number, y: number, z: number) {
  pad.rotateY(Math.PI);
  pad.rotateX(recline);
  pad.translate(0, y, z);
  return pad;
}

function buildSeat(detail: number) {
  const pad = buildPad({
    width: 0.49,
    length: SEAT_PAD.length,
    thickness: SEAT_PAD.thickness,
    corner: 0.1,
    frontShare: SEAT_PAD.frontShare,
    // Waterfall front edge (v = 1), so the cushion does not cut into thighs.
    curve: (v) => -0.03 * smoothstep(0.7, 1, v),
    wrap: 0.01,
    seams: [0.34, 0.66],
    columns: 14 * detail,
    rows: 12 * detail,
  });
  // Lay it flat: front of the pad up, v = 1 at the front edge of the seat.
  pad.rotateX(-Math.PI / 2);
  pad.translate(
    0,
    SEAT_TOP - SEAT_PAD.thickness * SEAT_PAD.frontShare,
    SEAT_PAD.length / 2,
  );
  return pad;
}

const BACK_PAD: Omit<PadSpec, "columns" | "rows"> = {
  width: 0.47,
  widthEnd: 0.4,
  length: 0.57,
  thickness: 0.05,
  corner: 0.11,
  frontShare: 0.6,
  curve: lumbar,
  wrap: 0.04,
  seams: [0.3, 0.52, 0.74],
};

const HEAD_PAD: Omit<PadSpec, "columns" | "rows"> = {
  width: 0.27,
  length: 0.135,
  thickness: 0.05,
  corner: 0.05,
  frontShare: 0.6,
  wrap: 0.018,
};

/** A hard shell a little larger than its pad, sitting just behind it. */
function shellFor(
  pad: Omit<PadSpec, "columns" | "rows">,
  grow: number,
  detail: number,
) {
  const shell = buildPad({
    ...pad,
    width: pad.width + grow,
    widthEnd: (pad.widthEnd ?? pad.width) + grow,
    length: pad.length + grow,
    corner: pad.corner + grow / 2,
    thickness: 0.024,
    frontShare: 0.4,
    seams: undefined,
    columns: 8 * detail,
    rows: 10 * detail,
  });
  shell.translate(0, -grow / 2, -pad.thickness * (1 - pad.frontShare) - 0.006);
  return shell;
}

/**
 * A bar swept along a path in the X = `x` plane, widened across `axis`.
 * A tube has no end faces, and an open end shows as a hole from behind, so
 * both ends are closed with a rounded cap.
 */
function sweptBar(
  points: readonly Vec3[],
  radius: number,
  widen: number,
  axis: "x" | "z",
  segments: number,
) {
  const curve = new CatmullRomCurve3(
    points.map(([x, y, z]) => new Vector3(x, y, z)),
    false,
    "centripetal",
  );
  const parts: BufferGeometry[] = [
    new TubeGeometry(curve, segments, radius, 10, false),
  ];
  for (const end of [points[0]!, points[points.length - 1]!]) {
    parts.push(place(new SphereGeometry(radius, 10, 6), end));
  }
  const bar = mergeParts(parts);
  const [x, , z] = points[points.length - 1]!;
  // Scale about the path so the bar widens in place instead of moving.
  bar.translate(-x, 0, -z);
  bar.scale(axis === "x" ? widen : 1, 1, axis === "z" ? widen : 1);
  bar.translate(x, 0, z);
  return bar;
}

/** One arm of the base: a tapered, slightly flattened bar pointing at +X. */
function spoke(angle: number) {
  const inner: Vec3 = [0.04, 0.108, 0];
  const outer: Vec3 = [SPOKE_REACH, 0.086, 0];
  const length = Math.hypot(outer[0] - inner[0], outer[1] - inner[1]);
  const bar = new CylinderGeometry(0.016, 0.026, length, 10);
  bar.scale(0.72, 1, 1);
  bar.rotateZ(-Math.PI / 2 + Math.atan2(outer[1] - inner[1], outer[0] - inner[0]));
  bar.translate((inner[0] + outer[0]) / 2, (inner[1] + outer[1]) / 2, 0);
  bar.rotateY(angle);
  return bar;
}

/** Where the tip of spoke `index` is, and which way its caster trails. */
function casterAt(index: number) {
  const angle = (index / SPOKES) * Math.PI * 2 + Math.PI / 2;
  // A used chair never has its casters lined up.
  const swivel = angle + [0.5, -0.9, 1.7, 0.2, -1.3][index % SPOKES]!;
  return {
    angle,
    swivel,
    x: Math.cos(angle) * SPOKE_REACH,
    z: -Math.sin(angle) * SPOKE_REACH,
  };
}

function casterPart(part: BufferGeometry, index: number, trail: number) {
  const caster = casterAt(index);
  part.rotateZ(Math.PI / 2);
  part.translate(0, GROUND + WHEEL_RADIUS, trail);
  part.rotateY(caster.swivel);
  part.translate(caster.x, 0, caster.z);
  return part;
}

function buildPlastic(detail: number) {
  const parts: BufferGeometry[] = [
    upright(shellFor(BACK_PAD, 0.03, detail), BACK.recline, BACK.y, BACK.z),
    upright(shellFor(HEAD_PAD, 0.018, detail), HEADREST.recline, HEADREST.y, HEADREST.z),
    // Spine from the tilt mechanism up the back of the shell.
    sweptBar(
      [
        [0, 0.35, 0.06],
        [0, 0.34, 0.18],
        [0, 0.385, 0.245],
        [0, 0.5, 0.243],
        [0, 0.66, 0.246],
        [0, 0.8, 0.292],
        [0, 0.87, 0.31],
      ],
      0.021,
      2.4,
      "x",
      Math.round(28 * detail),
    ),
    // Headrest bracket.
    sweptBar(
      [
        [0, 0.98, 0.325],
        [0, 1.07, 0.345],
        [0, 1.17, 0.345],
        [0, 1.255, 0.33],
      ],
      0.011,
      3,
      "x",
      Math.round(12 * detail),
    ),
    place(slabPart(0.43, 0.42, 0.028, 0.07, 0.006), [0, 0.385, 0]),
    place(slabPart(0.17, 0.24, 0.055, 0.03, 0.006), [0, 0.345, 0.02]),
    tubePart([0.07, 0.345, -0.03], [0.24, 0.352, -0.05], 0.006, 8),
    place(slabPart(0.05, 0.024, 0.008, 0.008, 0.002), [0.255, 0.353, -0.052]),
    cylinderPart(0.027, 0.031, 0.15, [0, 0.185, 0], 20),
    cylinderPart(0.034, 0.034, 0.012, [0, 0.262, 0], 20),
    cylinderPart(0.05, 0.062, 0.05, [0, 0.105, 0], 24),
  ];
  for (let index = 0; index < SPOKES; index++) {
    parts.push(spoke(casterAt(index).angle));
    // Fender: a half cylinder over the pair of wheels.
    parts.push(
      casterPart(
        new CylinderGeometry(0.031, 0.031, 0.046, 14, 1, false, 0, Math.PI),
        index,
        0.016,
      ),
    );
  }
  for (const side of [-1, 1]) {
    const x = side * ARM_X;
    parts.push(
      sweptBar(
        [
          [side * 0.19, 0.372, ARM_Z],
          [side * 0.245, 0.372, ARM_Z],
          [x - side * 0.006, 0.41, ARM_Z],
          [x, 0.52, ARM_Z],
          [x, 0.66, ARM_Z],
        ],
        0.017,
        1.9,
        "z",
        Math.round(20 * detail),
      ),
      place(slabPart(0.078, 0.25, 0.014, 0.034, 0.003), [x, 0.664, ARM_Z]),
    );
  }
  return mergeParts(parts);
}

function buildMetal() {
  const parts: BufferGeometry[] = [
    cylinderPart(0.018, 0.018, 0.09, [0, 0.29, 0], 16),
    cylinderPart(0.03, 0.03, 0.005, [0, 0.1325, 0], 20),
  ];
  for (let index = 0; index < SPOKES; index++) {
    const { x, z } = casterAt(index);
    parts.push(cylinderPart(0.008, 0.008, 0.03, [x, 0.072, z], 8));
  }
  return mergeParts(parts);
}

function buildRubber(detail: number) {
  const parts: BufferGeometry[] = [];
  const segments = Math.round(18 * detail);
  for (let index = 0; index < SPOKES; index++) {
    for (const side of [-1, 1]) {
      const wheel = new CylinderGeometry(WHEEL_RADIUS, WHEEL_RADIUS, 0.017, segments);
      wheel.translate(0, side * 0.0155, 0);
      parts.push(casterPart(wheel, index, 0.016));
    }
  }
  for (const side of [-1, 1]) {
    parts.push(
      place(slabPart(0.086, 0.27, 0.026, 0.04, 0.009), [side * ARM_X, 0.684, ARM_Z]),
    );
  }
  return mergeParts(parts);
}

/** `detail` is the tier's 0.5 / 0.75 / 1 scale for curved surfaces. */
export function buildChair(detail: number): ChairGeometry {
  const fabric = mergeParts([
    buildSeat(detail),
    upright(
      buildPad({ ...BACK_PAD, columns: 14 * detail, rows: 18 * detail }),
      BACK.recline,
      BACK.y,
      BACK.z,
    ),
    upright(
      buildPad({ ...HEAD_PAD, columns: 8 * detail, rows: 5 * detail }),
      HEADREST.recline,
      HEADREST.y,
      HEADREST.z,
    ),
  ]);
  const plastic = buildPlastic(detail);
  const metal = buildMetal();
  const rubber = buildRubber(detail);
  return {
    fabric,
    plastic,
    metal,
    rubber,
    dispose() {
      fabric.dispose();
      plastic.dispose();
      metal.dispose();
      rubber.dispose();
    },
  };
}
