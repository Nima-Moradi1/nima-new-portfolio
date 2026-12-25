/**
 * Static geometry of the room: two walls that meet in a corner (the side
 * wall has the window opening), the window reveal, and the trim (skirting,
 * window frame and sill). Pure geometry builders; room.tsx owns the meshes.
 */

import { BufferAttribute, BufferGeometry, PlaneGeometry } from "three";
import { boxPart, mergeParts } from "./geometry";
import { ROOM, WINDOW } from "./layout";

type Rect = { u0: number; u1: number; v0: number; v1: number };

type WallOptions = {
  /** Maps wall coordinates (u along the wall, v up) to a world position. */
  toWorld: (u: number, v: number) => [number, number, number];
  normal: [number, number, number];
  uCuts: number[];
  vCuts: number[];
  hole?: Rect;
  /** Baked ambient occlusion: 1 = full wall colour. */
  shade: (u: number, v: number) => number;
  /** Reverse the triangle winding so the face points along `normal`. */
  flip: boolean;
};

function sortedCuts(values: number[]): number[] {
  return [...new Set(values.map((value) => +value.toFixed(4)))].sort(
    (a, b) => a - b,
  );
}

/** Cuts every `step` metres between `from` and `to`, ends included. */
function range(from: number, to: number, step: number): number[] {
  const count = Math.max(1, Math.round((to - from) / step));
  return Array.from({ length: count + 1 }, (_, i) => from + ((to - from) * i) / count);
}

function wallGrid(options: WallOptions): BufferGeometry {
  const us = sortedCuts(options.uCuts);
  const vs = sortedCuts(options.vCuts);
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const { hole } = options;

  const vertex = (u: number, v: number) => {
    positions.push(...options.toWorld(u, v));
    normals.push(...options.normal);
    uvs.push(u, v);
    const shade = options.shade(u, v);
    colors.push(shade, shade, shade);
  };

  for (let i = 0; i < us.length - 1; i++) {
    for (let j = 0; j < vs.length - 1; j++) {
      const u0 = us[i]!;
      const u1 = us[i + 1]!;
      const v0 = vs[j]!;
      const v1 = vs[j + 1]!;
      const inHole =
        hole !== undefined &&
        u0 >= hole.u0 - 1e-4 &&
        u1 <= hole.u1 + 1e-4 &&
        v0 >= hole.v0 - 1e-4 &&
        v1 <= hole.v1 + 1e-4;
      if (inHole) continue;
      const corners: [number, number][] = options.flip
        ? [[u0, v0], [u1, v1], [u1, v0], [u0, v0], [u0, v1], [u1, v1]]
        : [[u0, v0], [u1, v0], [u1, v1], [u0, v0], [u1, v1], [u0, v1]];
      for (const [u, v] of corners) vertex(u, v);
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("normal", new BufferAttribute(new Float32Array(normals), 3));
  geometry.setAttribute("uv", new BufferAttribute(new Float32Array(uvs), 2));
  geometry.setAttribute("color", new BufferAttribute(new Float32Array(colors), 3));
  return geometry;
}

export function windowRect(): Rect {
  const [, centerY, centerZ] = WINDOW.center;
  return {
    u0: centerZ - WINDOW.width / 2,
    u1: centerZ + WINDOW.width / 2,
    v0: centerY - WINDOW.height / 2,
    v1: centerY + WINDOW.height / 2,
  };
}

/** Darkening towards the floor, the ceiling line and the corner. */
function occlusion(cornerDistance: number, height: number): number {
  const floor = 0.2 * Math.exp(-height / 0.22);
  const corner = 0.22 * Math.exp(-cornerDistance / 0.5);
  const top = 0.1 * Math.pow(height / ROOM.wallHeight, 3);
  return Math.max(0.45, 1 - floor - corner - top);
}

/** Both walls and the window reveal, vertex-shaded, for the `wall` material. */
export function buildWalls(): BufferGeometry {
  const hole = windowRect();
  const heights = [0, 0.06, 0.14, 0.3, 0.6, hole.v0, hole.v1, 2.3, ROOM.wallHeight];
  const nearCorner = (edge: number) => [edge - 0.12, edge - 0.3, edge - 0.6, edge - 1];

  const side = wallGrid({
    toWorld: (u, v) => [ROOM.sideWallX, v, u],
    normal: [-1, 0, 0],
    uCuts: [
      ...range(ROOM.minZ, ROOM.rearWallZ, 0.6),
      hole.u0,
      hole.u1,
      ...nearCorner(ROOM.rearWallZ),
    ],
    vCuts: heights,
    hole,
    shade: (u, v) => occlusion(ROOM.rearWallZ - u, v),
    flip: false,
  });

  const rear = wallGrid({
    toWorld: (u, v) => [u, v, ROOM.rearWallZ],
    normal: [0, 0, -1],
    uCuts: [...range(ROOM.minX, ROOM.sideWallX, 0.6), ...nearCorner(ROOM.sideWallX)],
    vCuts: heights,
    shade: (u, v) => occlusion(ROOM.sideWallX - u, v),
    flip: true,
  });

  // The four faces of the opening, running outwards through the wall.
  const outer = ROOM.sideWallX + WINDOW.revealDepth;
  const reveal = (
    a: [number, number],
    b: [number, number],
    normal: [number, number, number],
    shade: number,
    flip: boolean,
  ) =>
    wallGrid({
      // u runs from the wall plane (0) to the outside (1); v from a to b.
      toWorld: (u, v) => [
        ROOM.sideWallX + (outer - ROOM.sideWallX) * u,
        a[0] + (b[0] - a[0]) * v,
        a[1] + (b[1] - a[1]) * v,
      ],
      normal,
      uCuts: [0, 1],
      vCuts: [0, 1],
      shade: (u) => shade * (1 - 0.18 * u),
      flip,
    });

  return mergeParts([
    side,
    rear,
    reveal([hole.v0, hole.u0], [hole.v0, hole.u1], [0, 1, 0], 1.0, true),
    reveal([hole.v1, hole.u0], [hole.v1, hole.u1], [0, -1, 0], 0.72, false),
    reveal([hole.v0, hole.u0], [hole.v1, hole.u0], [0, 0, 1], 0.86, false),
    reveal([hole.v0, hole.u1], [hole.v1, hole.u1], [0, 0, -1], 0.86, true),
  ]);
}

/** Skirting boards, window casing, sill and glazing bars: one white mesh. */
export function buildTrim(): BufferGeometry {
  const hole = windowRect();
  const { skirtingHeight: h, skirtingDepth: d } = ROOM;
  const sideLength = ROOM.rearWallZ - ROOM.minZ;
  const rearLength = ROOM.sideWallX - ROOM.minX;
  const [, windowY, windowZ] = WINDOW.center;
  const casing = 0.055;
  const proud = 0.012;
  const bar = 0.034;
  const glazingX = ROOM.sideWallX + WINDOW.revealDepth - 0.035;
  const insideX = ROOM.sideWallX - proud / 2;

  return mergeParts([
    // Skirting along both walls.
    boxPart([d, h, sideLength], [ROOM.sideWallX - d / 2, h / 2, ROOM.minZ + sideLength / 2]),
    boxPart([rearLength, h, d], [ROOM.minX + rearLength / 2, h / 2, ROOM.rearWallZ - d / 2]),
    // Casing around the opening, slightly proud of the wall.
    boxPart([proud, casing, WINDOW.width + casing * 2], [insideX, hole.v1 + casing / 2, windowZ]),
    boxPart([proud, WINDOW.height, casing], [insideX, windowY, hole.u0 - casing / 2]),
    boxPart([proud, WINDOW.height, casing], [insideX, windowY, hole.u1 + casing / 2]),
    // Sill board, reaching into the room.
    boxPart(
      [WINDOW.revealDepth + 0.075, 0.028, WINDOW.width + casing * 2 + 0.03],
      [ROOM.sideWallX + WINDOW.revealDepth / 2 - 0.0375, hole.v0 - 0.014, windowZ],
    ),
    // Sash frame and glazing bars at the outer end of the reveal.
    boxPart([bar, bar, WINDOW.width], [glazingX, hole.v1 - bar / 2, windowZ]),
    boxPart([bar, bar, WINDOW.width], [glazingX, hole.v0 + bar / 2, windowZ]),
    boxPart([bar, WINDOW.height, bar], [glazingX, windowY, hole.u0 + bar / 2]),
    boxPart([bar, WINDOW.height, bar], [glazingX, windowY, hole.u1 - bar / 2]),
    boxPart([bar * 0.8, WINDOW.height, bar * 0.8], [glazingX, windowY, windowZ]),
    boxPart(
      [bar * 0.8, bar * 0.8, WINDOW.width],
      [glazingX, hole.v0 + WINDOW.height * 0.62, windowZ],
    ),
  ]);
}

/**
 * The sky behind the window: a quad with a vertical gradient written into
 * vertex colours (bottom two vertices = horizon, top two = zenith).
 */
export function buildSky(): PlaneGeometry {
  const margin = 0.16;
  const geometry = new PlaneGeometry(
    WINDOW.width + margin * 2,
    WINDOW.height + margin * 2,
  );
  geometry.rotateY(-Math.PI / 2);
  geometry.translate(
    ROOM.sideWallX + WINDOW.revealDepth + 0.01,
    WINDOW.center[1],
    WINDOW.center[2],
  );
  geometry.setAttribute("color", new BufferAttribute(new Float32Array(12), 3));
  return geometry;
}

/** The floor: one quad with its UVs in plank-texture tiles. */
export function buildFloor(tileMetres: number): PlaneGeometry {
  const width = ROOM.sideWallX - ROOM.minX;
  const depth = ROOM.rearWallZ - ROOM.minZ;
  const geometry = new PlaneGeometry(width, depth);
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(ROOM.minX + width / 2, ROOM.floorY, ROOM.minZ + depth / 2);
  const uv = geometry.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (uv.getX(i) * width) / tileMetres, (uv.getY(i) * depth) / tileMetres);
  }
  return geometry;
}
