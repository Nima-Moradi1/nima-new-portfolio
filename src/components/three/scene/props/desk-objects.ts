/**
 * The small things on and at the desk, as vertex-coloured parts in world
 * space: phone body, notebook and pen, the headphones on their hook, the
 * easel that holds the résumé sheet and the coffee in the mug.
 */

import { PlaneGeometry, TorusGeometry, type BufferGeometry } from "three";
import { boxPart, cylinderPart, mergeParts, paint, place, slabPart, tubePart } from "../geometry";
import { DESK, PROPS, RESUME, type Vec3 } from "../layout";
import { PHONE_RECT, rectUv } from "./atlas";
import { INK } from "./colors";
import { mapUv, taperPart, tint, torusPart } from "./parts";

const SURFACE = DESK.surfaceY;

/* ------------------------------------------------------------------ */
/* Phone                                                              */
/* ------------------------------------------------------------------ */

const PHONE_YAW = 0.3;
const PHONE_THICKNESS = 0.0085;

function phoneParts(): BufferGeometry[] {
  const [x, , z] = PROPS.phone;
  const body = place(
    slabPart(0.072, 0.15, PHONE_THICKNESS, 0.011, 0.002),
    [x, SURFACE + PHONE_THICKNESS / 2, z],
    [0, PHONE_YAW, 0],
  );
  return [paint(body, INK.plastic)];
}

/** The lit screen, lying on the phone with its top edge away from him. */
export function buildPhoneScreen(): BufferGeometry {
  const [x, , z] = PROPS.phone;
  const screen = mapUv(new PlaneGeometry(0.064, 0.14), rectUv(PHONE_RECT));
  screen.rotateX(-Math.PI / 2);
  return place(screen, [x, SURFACE + PHONE_THICKNESS + 0.0004, z], [0, PHONE_YAW, 0]);
}

/* ------------------------------------------------------------------ */
/* Notebook and pen                                                   */
/* ------------------------------------------------------------------ */

const NOTEBOOK_YAW = -0.12;
const PEN_RADIUS = 0.0042;

function notebookParts(): BufferGeometry[] {
  const [x, , z] = PROPS.notebook;
  const covers = [
    slabPart(0.15, 0.21, 0.003, 0.007, 0.001).translate(0, 0.0015, 0),
    slabPart(0.15, 0.21, 0.003, 0.007, 0.001).translate(0, 0.0155, 0),
  ];
  const pages = boxPart([0.145, 0.011, 0.205], [0.0015, 0.0085, 0]);
  const band = boxPart([0.007, 0.0176, 0.2108], [0.05, 0.0088, 0]);
  const notebook = mergeParts([
    ...tint(covers, INK.plastic),
    paint(pages, INK.paper),
    paint(band, INK.accent),
  ]);
  return [place(notebook, [x, SURFACE, z], [0, NOTEBOOK_YAW, 0])];
}

function penParts(): BufferGeometry[] {
  // PROPS.pen gives the spot; a pen lies on the desk, so its height is the
  // desk surface plus its own radius.
  const [x, , z] = PROPS.pen;
  const y = SURFACE + PEN_RADIUS;
  const point = (t: number): Vec3 => [x + 0.024 * (t - 0.5), y, z + 0.14 * (t - 0.5)];
  return [
    paint(tubePart(point(0.1), point(0.86), PEN_RADIUS, 10), INK.steel),
    paint(taperPart(point(0.1), point(0), PEN_RADIUS, 0.0009, 10), INK.iron),
    paint(tubePart(point(0.86), point(1), PEN_RADIUS + 0.0003, 10), INK.plastic),
    paint(tubePart(point(0.52), point(0.56), PEN_RADIUS + 0.0005, 10), INK.accent),
  ];
}

/* ------------------------------------------------------------------ */
/* Headphones on a hook under the end of the desk top                 */
/* ------------------------------------------------------------------ */

const BAND_RADIUS = 0.078;
const BAND_TUBE = 0.006;
const CUP_RADIUS = 0.04;
const CUP_DEPTH = 0.03;

function headphoneParts(): BufferGeometry[] {
  const [x, y, z] = PROPS.headphones;
  const deskEnd = DESK.center[0] - DESK.size[0] / 2;
  const underside = DESK.center[1] - DESK.size[1] / 2;
  // The band hangs over the bar of the hook; everything else follows.
  const barTop = y + BAND_RADIUS + 0.027;
  const bandCenterY = barTop + BAND_TUBE - BAND_RADIUS;
  const hook = [
    boxPart([0.05, 0.004, 0.05], [deskEnd + 0.027, underside - 0.002, z]),
    boxPart([0.006, underside - barTop + 0.004, 0.03], [deskEnd + 0.004, (underside + barTop - 0.004) / 2, z]),
    boxPart([0.078, 0.006, 0.03], [deskEnd - 0.032, barTop - 0.003, z]),
    boxPart([0.006, 0.016, 0.03], [deskEnd - 0.068, barTop + 0.002, z]),
  ];
  // A strap, not a wire: the ring is widened across its own plane.
  const band = place(
    new TorusGeometry(BAND_RADIUS, BAND_TUBE, 8, 28, Math.PI).scale(1, 1, 2.2),
    [x, bandCenterY, z],
    [0, Math.PI / 2, 0],
  );
  const parts: BufferGeometry[] = [...tint(hook, INK.iron), paint(band, INK.plastic)];
  for (const side of [-1, 1]) {
    const outer = z + side * BAND_RADIUS;
    const cup = z + side * (BAND_RADIUS - BAND_TUBE - CUP_DEPTH / 2);
    const cushion = z + side * (BAND_RADIUS - BAND_TUBE - CUP_DEPTH - 0.006);
    parts.push(
      paint(tubePart([x, bandCenterY, outer], [x, y, outer], 0.0045, 8), INK.steel),
      paint(tubePart([x, y, outer], [x, y, cup], 0.006, 8), INK.steel),
      paint(cylinderPart(CUP_RADIUS, CUP_RADIUS - 0.004, CUP_DEPTH, [x, y, cup], 24, [side * Math.PI / 2, 0, 0]), INK.plastic),
      paint(torusPart(0.027, 0.0125, [x, y, cushion], undefined, Math.PI * 2, 20), INK.cushion),
      paint(cylinderPart(0.02, 0.02, 0.004, [x, y, cushion], 16, [Math.PI / 2, 0, 0]), INK.fabric),
    );
  }
  return parts;
}

/* ------------------------------------------------------------------ */
/* The easel under the résumé sheet                                   */
/* ------------------------------------------------------------------ */

/** The board is this much larger than the sheet on each side. */
export const BOARD_MARGIN = 0.012;
/** The sheet lies this far in front of the board. */
export const SHEET_GAP = 0.0012;
const BOARD_THICKNESS = 0.005;

/**
 * Built around the centre of the sheet in the sheet's yawed frame (+Z is
 * the side the sheet faces, +Y is up), then turned and moved to RESUME.
 */
function easelParts(): BufferGeometry[] {
  const [width, height] = RESUME.size;
  const lean = RESUME.lean;
  // Unit vectors of the leaning sheet: up its surface, and out of it.
  const up: Vec3 = [0, Math.cos(lean), Math.sin(lean)];
  const out: Vec3 = [0, -Math.sin(lean), Math.cos(lean)];
  const at = (along: number, off: number): Vec3 => [
    0,
    up[1] * along + out[1] * off,
    up[2] * along + out[2] * off,
  ];
  // The board runs from the desk to a little above the sheet.
  const drop = RESUME.position[1] - SURFACE;
  const boardOff = -(SHEET_GAP + BOARD_THICKNESS / 2);
  const bottom = -(drop + out[1] * (boardOff - BOARD_THICKNESS / 2)) / up[1];
  const top = height / 2 + 0.018;
  const boardWidth = width + BOARD_MARGIN * 2;
  const board = boxPart([boardWidth, top - bottom, BOARD_THICKNESS], at((top + bottom) / 2, boardOff), [lean, 0, 0]);
  const ledge = boxPart([boardWidth, 0.006, 0.011], at(-height / 2 - 0.0035, 0.003), [lean, 0, 0]);
  const clip = [
    boxPart([0.076, 0.022, 0.006], at(height / 2 - 0.005, 0.003), [lean, 0, 0]),
    boxPart([0.03, 0.014, 0.011], at(height / 2 + 0.008, 0.0045), [lean, 0, 0]),
  ];
  const hinge = at(0.07, boardOff - BOARD_THICKNESS / 2);
  const legs = [-0.055, 0.055].map((x) =>
    tubePart(
      [x, hinge[1], hinge[2]],
      [x, -drop + 0.004, hinge[2] - 0.078],
      0.004,
      8,
    ),
  );
  const easel = mergeParts([
    paint(board, INK.cushion),
    paint(ledge, INK.iron),
    ...tint(clip, INK.steel),
    ...tint(legs, INK.iron),
  ]);
  return [place(easel, RESUME.position, [0, RESUME.yaw, 0])];
}

/* ------------------------------------------------------------------ */

/** The coffee: a dark disc just below the rim of the mug. */
function coffeeParts(): BufferGeometry[] {
  const [x, y, z] = PROPS.mug;
  return [paint(cylinderPart(0.0358, 0.0358, 0.002, [x, y + 0.083, z], 24), INK.coffee, 0.5)];
}

export function deskPaintedParts(): BufferGeometry[] {
  return [
    ...phoneParts(),
    ...notebookParts(),
    ...penParts(),
    ...headphoneParts(),
    ...easelParts(),
    ...coffeeParts(),
  ];
}
