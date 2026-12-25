/**
 * The moving parts of the eyes: the lids (one mesh for all four, with a
 * morph target that closes the upper two) and one iris, drawn twice as an
 * instanced mesh so each eye can turn about its own centre.
 *
 * A lid is a strip of the eye's ellipsoid, a little larger than the
 * eyeball, from the edge of the opening (head-features.ts) out to where
 * the ellipsoid dives under the face. Head space as in head-skin.ts.
 */

import { BufferAttribute, type BufferGeometry } from "three";
import { lerp } from "../math";
import { bell } from "./curve";
import { EYE, lowerEdge, upperEdge } from "./head-features";
import { writeFace } from "./head-skin";
import { buildGrid, mergeSurfaces, segments, shade, tint, TONE } from "./surface";

/** How far past the corners the lids run, and how far up and down. */
const LID_SPAN = EYE.halfAngle + 0.3;
const LID_LIMIT = 1.25;
/** The folded lid margin touches the eyeball just above the iris. */
const MARGIN_STAND = 0.0007;
const LID_ROWS = 7;

/**
 * One lid. `blink` 1 moves the edge of an upper lid down onto the lower
 * lid; the outer end of the strip stays where it is, so the lid stretches
 * over the eye like the real one.
 */
function buildLid(
  side: 1 | -1,
  upper: boolean,
  blink: number,
  detail: number,
): BufferGeometry {
  const columns = segments(26, detail, 12);
  return buildGrid(
    { columns, rows: LID_ROWS, inside: [side * EYE.x, EYE.y, -EYE.f] },
    (column, row, out) => {
      const azimuth = lerp(-LID_SPAN, LID_SPAN, column / (columns - 1));
      const low = lowerEdge(azimuth);
      const edge = upper ? lerp(upperEdge(azimuth), low + 0.02, blink) : low;
      // Row 0 folds the margin in onto the eyeball; the rest is the lid.
      const s = row === 0 ? 0 : (row - 1) / (LID_ROWS - 2);
      const elevation = lerp(edge, upper ? LID_LIMIT : -LID_LIMIT, Math.pow(s, 1.6));
      const stand = row === 0 ? MARGIN_STAND : EYE.lid;
      const ring = Math.cos(elevation);
      writeFace(
        out,
        side * (EYE.x + (EYE.radiusX + stand) * Math.sin(azimuth) * ring),
        EYE.y + (EYE.radius + stand) * Math.sin(elevation),
        EYE.f + (EYE.radius + stand) * Math.cos(azimuth) * ring,
      );
      // The lash line: dark on the upper margin, only a hint on the lower.
      const lash = row === 0 ? 1 : row === 1 ? 0.85 : row === 2 ? 0.35 : 0;
      tint(out, TONE.hair, TONE.skin, lash * (upper ? 0.92 : 0.3));
      shade(out, upper ? 0.9 : 0.94);
    },
  );
}

function buildLidSet(blink: number, detail: number): BufferGeometry {
  return mergeSurfaces([
    buildLid(1, true, blink, detail),
    buildLid(-1, true, blink, detail),
    buildLid(1, false, 0, detail),
    buildLid(-1, false, 0, detail),
  ]);
}

/**
 * All four lids, open, with morph target 0 holding the closed positions
 * (absolute, not relative). Drive `morphTargetInfluences[0]` with the blink.
 */
export function buildLids(detail: number): BufferGeometry {
  const open = buildLidSet(0, detail);
  const closed = buildLidSet(1, detail);
  const positions = closed.getAttribute("position");
  open.morphAttributes.position = [
    new BufferAttribute(new Float32Array(positions.array), 3),
  ];
  closed.dispose();
  return open;
}

/** The visible iris, and how far the cornea stands off the eyeball. */
export const IRIS = { radius: 0.0057, stand: 0.0004, pupil: 0.37 } as const;

const PUPIL = [0.011, 0.009, 0.008] as const;
const CATCHLIGHT = [0.82, 0.82, 0.78] as const;

/**
 * One iris as a spherical cap centred on the eye, looking down -z. The
 * colours are absolute (it is drawn with a white, glossy material): a
 * pupil, a dark brown iris that is a little lighter half way out, a dark
 * limbal ring, and a small painted catchlight so the eyes look alive even
 * where no light source happens to reflect.
 */
export function buildIris(detail: number): BufferGeometry {
  const columns = segments(26, detail, 14);
  const rows = 8;
  const radius = EYE.radius + IRIS.stand;
  const reach = (IRIS.radius / EYE.radius) * 1.05;
  return buildGrid(
    { columns, rows, closed: true, inside: [0, 0, 0] },
    (column, row, out) => {
      const rho = row / (rows - 1);
      const around = (column / columns) * Math.PI * 2;
      const angle = rho * reach;
      const x = Math.sin(angle) * Math.cos(around);
      const y = Math.sin(angle) * Math.sin(around);
      out.x = radius * x;
      out.y = radius * y;
      out.z = -radius * Math.cos(angle);
      const inIris = rho > IRIS.pupil ? 1 : 0;
      const glow = (0.75 + 0.6 * bell(rho - 0.66, 0.16)) * (rho > 0.9 ? 0.45 : 1);
      // Up and towards the camera side (his left) for both eyes.
      const light = bell(Math.hypot(x / reach + 0.34, y / reach - 0.4), 0.16);
      out.r = lerp(lerp(PUPIL[0], TONE.iris.r * glow, inIris), CATCHLIGHT[0], light);
      out.g = lerp(lerp(PUPIL[1], TONE.iris.g * glow, inIris), CATCHLIGHT[1], light);
      out.b = lerp(lerp(PUPIL[2], TONE.iris.b * glow, inIris), CATCHLIGHT[2], light);
    },
  );
}
