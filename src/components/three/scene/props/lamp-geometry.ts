/**
 * Geometry of the desk lamp: a weighted foot with a swivel, two arms with
 * hinge knuckles, and a spun-metal head with a globe bulb.
 *
 * Everything is modelled in world space from LAMP in layout.ts. The enamel
 * (foot, arms, shade) and the dark hardware (swivel, collars, hinges) are
 * one mesh: the parts carry a vertex colour that multiplies the material's
 * colour, so the whole lamp costs one draw call per pass.
 */

import {
  BufferAttribute,
  CylinderGeometry,
  Quaternion,
  Vector3,
  type BufferGeometry,
} from "three";
import { cylinderPart, mergeParts, paint, place, tubePart } from "../geometry";
import { LAMP, type Vec3 } from "../layout";
import { PALETTES } from "../palette";
import {
  AIM,
  BASE_JOINT,
  BULB_DISTANCE,
  BULB_RADIUS,
  HINGE_AXIS,
  along,
} from "./lamp-light";
import { lathePart, spherePart, type Profile } from "./parts";

const ARM_RADIUS = 0.0085;
/** Vertex colours: the enamel shows the material colour, hardware is dark. */
const ENAMEL = "#ffffff";
const HARDWARE = PALETTES.dark.colors.metalDark;

/** Turns a head modelled hanging along -Y towards the aim point. */
function headRotation(): Quaternion {
  return new Quaternion().setFromUnitVectors(
    new Vector3(0, -1, 0),
    new Vector3(AIM[0], AIM[1], AIM[2]),
  );
}

/** Move a part modelled around the head pivot into world space. */
function onHead<T extends BufferGeometry>(geometry: T): T {
  geometry.applyQuaternion(headRotation());
  geometry.translate(LAMP.headPivot[0], LAMP.headPivot[1], LAMP.headPivot[2]);
  return geometry;
}

/** A short bar centred on `center` along the hinge axis. */
function hingeBar(center: Vec3, length: number, radius: number, offset = 0) {
  const middle = along(center, HINGE_AXIS, offset);
  return tubePart(
    along(middle, HINGE_AXIS, -length / 2),
    along(middle, HINGE_AXIS, length / 2),
    radius,
    16,
  );
}

/** A sleeve around an arm, `distance` metres from `start` towards `end`. */
function collar(start: Vec3, end: Vec3, distance: number, length: number) {
  const span = Math.hypot(end[0] - start[0], end[1] - start[1], end[2] - start[2]);
  const axis: Vec3 = [
    (end[0] - start[0]) / span,
    (end[1] - start[1]) / span,
    (end[2] - start[2]) / span,
  ];
  return tubePart(
    along(start, axis, distance),
    along(start, axis, distance + length),
    ARM_RADIUS + 0.0035,
    14,
  );
}

const FOOT: Profile = [
  [0, 0],
  [0.08, 0],
  [0.086, 0.004],
  [0.086, 0.013],
  [0.081, 0.019],
  [0.04, 0.0225],
  [0.023, 0.027],
  [0.018, 0.035],
  [0.018, 0.044],
  [0, 0.044],
];

/** Outside of the shade, rim first, so the surface faces outwards. */
const SHADE: Profile = [
  [0.08, -0.149],
  [0.083, -0.1515],
  [LAMP.shadeRadius, -0.149],
  [0.0838, -0.132],
  [0.081, -0.115],
  [0.0762, -0.095],
  [0.069, -0.075],
  [0.06, -0.057],
  [0.05, -0.042],
  [0.043, -0.031],
  [0.038, -0.022],
  [0.0345, -0.013],
  [0.033, -0.005],
  [0.031, 0.008],
  [0.025, 0.015],
  [0, 0.0165],
];

/** Inside of the shade, back plate first, so the surface faces the bulb. */
const REFLECTOR: Profile = [
  [0, -0.02],
  [0.034, -0.02],
  [0.047, -0.042],
  [0.057, -0.057],
  [0.0655, -0.075],
  [0.0725, -0.095],
  [0.0775, -0.115],
  [0.0795, -0.132],
  [0.08, -0.149],
];

/** Foot, swivel, both arms, the hinge hardware and the shade: one mesh. */
export function buildLampBody(): BufferGeometry {
  const { elbow, headPivot } = LAMP;
  const enamel = [
    place(lathePart(FOOT, 40), LAMP.base),
    tubePart(BASE_JOINT, elbow, ARM_RADIUS, 14),
    tubePart(elbow, headPivot, ARM_RADIUS, 14),
    onHead(lathePart(SHADE, 40)),
  ];
  const hardware = [
    spherePart(0.019, BASE_JOINT, 18),
    collar(BASE_JOINT, elbow, 0.03, 0.024),
    collar(elbow, BASE_JOINT, 0.03, 0.02),
    // Elbow: a drum between the arms with a tightening knob on one side.
    hingeBar(elbow, 0.03, 0.019),
    hingeBar(elbow, 0.012, 0.012, 0.021),
    hingeBar(elbow, 0.004, 0.014, -0.017),
    collar(elbow, headPivot, 0.03, 0.02),
    // The bolt the head tilts on, with a knurled nut at each end.
    hingeBar(headPivot, 0.084, 0.0065),
    hingeBar(headPivot, 0.008, 0.013, 0.043),
    hingeBar(headPivot, 0.008, 0.013, -0.043),
  ];
  return mergeParts([
    ...enamel.map((part) => paint(part, ENAMEL)),
    ...hardware.map((part) => paint(part, HARDWARE)),
  ]);
}

/**
 * How brightly a point glows when the lamp is on, as a multiple of the glow
 * material's colour: the enamel is brightest next to the bulb, the socket
 * stays dark and the bulb itself is driven far past white.
 */
function reflectorGlow(y: number): number {
  const nearBulb = 1 - Math.min(1, Math.abs(y + BULB_DISTANCE) / 0.09);
  return 0.5 + 0.34 * nearBulb;
}

function weigh(geometry: BufferGeometry, weight: (y: number) => number) {
  const positions = geometry.getAttribute("position");
  const colors = new Float32Array(positions.count * 3);
  for (let i = 0; i < positions.count; i++) {
    colors.fill(weight(positions.getY(i)), i * 3, i * 3 + 3);
  }
  geometry.setAttribute("color", new BufferAttribute(colors, 3));
  return geometry;
}

/** Reflector, socket and bulb: everything that lights up. */
export function buildLampGlow(): BufferGeometry {
  const socketLength = BULB_DISTANCE - BULB_RADIUS - 0.012;
  return onHead(
    mergeParts([
      weigh(lathePart(REFLECTOR, 40), reflectorGlow),
      weigh(
        cylinderPart(0.014, 0.014, socketLength, [0, -0.02 - socketLength / 2, 0], 16),
        () => 0.2,
      ),
      weigh(spherePart(BULB_RADIUS, [0, -BULB_DISTANCE, 0], 24), () => 3),
    ]),
  );
}

const BEAM_LENGTH = 0.46;
const BEAM_END_RADIUS = 0.3;

/**
 * The visible beam: an open cone from the rim towards the desk. Its `uv.y`
 * runs from 1 at the rim to 0 at the far end, which the beam shader uses to
 * let it fade out before it reaches the desk.
 */
export function buildLampBeam(): BufferGeometry {
  const cone = new CylinderGeometry(0.078, BEAM_END_RADIUS, BEAM_LENGTH, 40, 1, true);
  cone.translate(0, -LAMP.shadeLength - BEAM_LENGTH / 2, 0);
  return onHead(cone);
}

/**
 * Invisible volumes around the thin parts. A lamp arm is three pixels wide
 * on a phone; the visitor should be able to hit it with a thumb.
 */
export function buildLampHitVolume(): BufferGeometry {
  const { base, elbow, headPivot, shadeLength } = LAMP;
  return mergeParts([
    cylinderPart(0.095, 0.095, 0.07, [base[0], base[1] + 0.035, base[2]], 10),
    tubePart(BASE_JOINT, elbow, 0.04, 8),
    tubePart(elbow, headPivot, 0.04, 8),
    tubePart(
      along(headPivot, AIM, -0.035),
      along(headPivot, AIM, shadeLength + 0.02),
      0.105,
      12,
    ),
  ]);
}
