/**
 * Static geometry of the desk: a solid wood top with eased edges on a dark
 * steel T-leg frame, with a cross beam, a cable tray under the rear edge, a
 * cable grommet and a power lead that drops to the skirting.
 */

import type { BufferGeometry } from "three";
import { boxPart, cylinderPart, mergeParts, place, slabPart, tubePart } from "./geometry";
import { DESK, ROOM } from "./layout";

const [width, thickness, depth] = DESK.size;
const underside = DESK.surfaceY - thickness;

export function buildDeskTop(): BufferGeometry {
  return place(slabPart(width, depth, thickness, 0.022, 0.0045), DESK.center);
}

export function buildDeskMat(): BufferGeometry {
  const [matWidth, matDepth] = DESK.matSize;
  return place(slabPart(matWidth, matDepth, 0.003, 0.014, 0.001), [
    DESK.matCenter[0],
    DESK.surfaceY + 0.0015,
    DESK.matCenter[2],
  ]);
}

export function buildDeskFrame(): BufferGeometry {
  const legX = width / 2 - DESK.legInset;
  const [columnWidth, columnDepth] = [0.078, 0.052];
  const footHeight = 0.024;
  const footLength = depth - 0.1;
  const bracketHeight = 0.022;
  const columnHeight = underside - bracketHeight - footHeight;
  const columnZ = 0.03;
  const beamZ = -0.2;
  const trayZ = -0.285;
  const trayY = underside - 0.115;
  const trayLength = 0.96;
  const parts: BufferGeometry[] = [];

  for (const side of [-1, 1]) {
    const x = side * legX;
    parts.push(
      // Foot, column and top bracket of one T-leg.
      boxPart([0.07, footHeight, footLength], [x, footHeight / 2, 0]),
      boxPart(
        [columnWidth, columnHeight, columnDepth],
        [x, footHeight + columnHeight / 2, columnZ],
      ),
      boxPart(
        [0.05, bracketHeight, depth - 0.16],
        [x, underside - bracketHeight / 2, 0],
      ),
      // Levelling feet.
      cylinderPart(0.016, 0.02, 0.008, [x, 0.004, footLength / 2 - 0.035], 12),
      cylinderPart(0.016, 0.02, 0.008, [x, 0.004, -footLength / 2 + 0.035], 12),
    );
  }

  parts.push(
    // Cross beam that ties the two legs together under the top.
    boxPart([legX * 2, 0.045, 0.028], [0, underside - 0.045, beamZ]),
    // Cable tray: a shallow open channel hung under the rear edge.
    boxPart([trayLength, 0.005, 0.11], [0.08, trayY, trayZ]),
    boxPart([trayLength, 0.05, 0.005], [0.08, trayY + 0.025, trayZ - 0.055]),
    boxPart([trayLength, 0.03, 0.005], [0.08, trayY + 0.015, trayZ + 0.055]),
    boxPart([0.005, 0.115, 0.02], [0.08 - trayLength / 2 + 0.06, trayY + 0.0575, trayZ - 0.03]),
    boxPart([0.005, 0.115, 0.02], [0.08 + trayLength / 2 - 0.06, trayY + 0.0575, trayZ - 0.03]),
    // Power strip lying in the tray.
    boxPart([0.3, 0.035, 0.05], [0.2, trayY + 0.02, trayZ]),
    // Grommet in the top, behind the monitor.
    cylinderPart(0.03, 0.03, 0.004, [0.28, DESK.surfaceY + 0.001, -0.31], 20),
    // Height controller under the front edge.
    boxPart([0.11, 0.018, 0.035], [-0.5, underside - 0.009, depth / 2 - 0.03]),
    // Power lead: tray, down the wall side, along to the skirting.
    tubePart([0.52, trayY + 0.02, trayZ], [0.7, trayY - 0.05, trayZ - 0.02], 0.005, 8),
    tubePart([0.7, trayY - 0.05, trayZ - 0.02], [0.76, 0.05, trayZ - 0.04], 0.005, 8),
    tubePart(
      [0.76, 0.05, trayZ - 0.04],
      [ROOM.sideWallX - ROOM.skirtingDepth, 0.05, trayZ - 0.12],
      0.005,
      8,
    ),
  );
  return mergeParts(parts);
}
