/**
 * Everything that hangs on the two walls: the picture frames, the floating
 * shelf, the books and the small objects on it. All geometry is built in
 * world space from layout.ts and returned as parts for the two merged
 * meshes of the props (vertex-coloured, and textured from the atlas).
 */

import { BoxGeometry, PlaneGeometry, type BufferGeometry } from "three";
import { boxPart, cylinderPart, paint, place, slabPart } from "../geometry";
import { FRAMES, SHELF, type Size2, type Vec3 } from "../layout";
import { lerp } from "../math";
import { PAGES_RECT, PRINT_RECT, coverUv, rectUv, spineRect } from "./atlas";
import {
  BOOKEND_THICKNESS,
  BOOKS,
  SHELF_TOP,
  SPINE_X,
  arrangeShelf,
  type BookPlacement,
} from "./books";
import { INK } from "./colors";
import { ellipsoidPart, lathePart, mapUv, spherePart, tint, type Profile } from "./parts";

export type Wall = "side" | "rear";

/** Width of the frame moulding, its depth off the wall and the mount. */
const MOULDING = 0.02;
const FRAME_DEPTH = 0.024;
const MOUNT = 0.032;
/** The picture surface sits this far off the wall, just proud of the mount. */
export const PICTURE_OFFSET = 0.0155;

/** `rotation.y` that turns a part modelled facing +Z into the room. */
export const WALL_YAW: Readonly<Record<Wall, number>> = {
  side: -Math.PI / 2,
  rear: Math.PI,
};

/** Size of the picture inside a frame of `size`. */
export function frameOpening(size: Size2): [number, number] {
  const border = 2 * (MOULDING + MOUNT);
  return [size[0] - border, size[1] - border];
}

function onWall<T extends BufferGeometry>(geometry: T, center: Vec3, wall: Wall): T {
  return place(geometry, center, [0, WALL_YAW[wall], 0]);
}

/** Four mitred-looking bars and a paper mount, modelled facing +Z. */
function frameParts(center: Vec3, size: Size2, wall: Wall): BufferGeometry[] {
  const [width, height] = size;
  const z = FRAME_DEPTH / 2;
  const bars = [
    boxPart([width, MOULDING, FRAME_DEPTH], [0, height / 2 - MOULDING / 2, z]),
    boxPart([width, MOULDING, FRAME_DEPTH], [0, -height / 2 + MOULDING / 2, z]),
    boxPart([MOULDING, height - 2 * MOULDING, FRAME_DEPTH], [width / 2 - MOULDING / 2, 0, z]),
    boxPart([MOULDING, height - 2 * MOULDING, FRAME_DEPTH], [-width / 2 + MOULDING / 2, 0, z]),
  ];
  const mount = boxPart([width - 2 * MOULDING, height - 2 * MOULDING, 0.004], [0, 0, 0.012]);
  return [...tint(bars, INK.frame), paint(mount, INK.mount)].map((part) =>
    onWall(part, center, wall),
  );
}

const POT: Profile = [
  [0, 0],
  [0.029, 0],
  [0.032, 0.003],
  [0.037, 0.05],
  [0.038, 0.056],
  [0.0355, 0.057],
  [0.034, 0.05],
  [0, 0.05],
];

/** A small succulent: a rosette of fat leaves in a glazed pot. */
function succulentParts(center: Vec3): BufferGeometry[] {
  const [x, y, z] = center;
  const leaves: BufferGeometry[] = [];
  const rings = [
    { count: 8, reach: 0.027, tilt: 0.45, turn: 0 },
    { count: 6, reach: 0.02, tilt: 0.95, turn: 0.4 },
    { count: 3, reach: 0.013, tilt: 1.35, turn: 0.9 },
  ];
  for (const ring of rings) {
    for (let index = 0; index < ring.count; index++) {
      const leaf = ellipsoidPart([0.0085, 0.0038, ring.reach / 2 + 0.004], 8);
      // Base at the centre of the rosette, tip pointing out and up.
      leaf.translate(0, 0, ring.reach / 2 + 0.002);
      leaf.rotateX(-ring.tilt);
      leaf.rotateY(ring.turn + (index / ring.count) * Math.PI * 2);
      leaf.translate(x, y + 0.052, z);
      leaves.push(paint(leaf, index % 2 === 0 ? INK.leaf : INK.leafDark));
    }
  }
  return [
    paint(place(lathePart(POT, 20), center), INK.ceramic),
    paint(cylinderPart(0.0342, 0.0342, 0.002, [x, y + 0.051, z], 16), INK.soil),
    ...leaves,
  ];
}

/** The rubber duck every programmer explains his bugs to. */
function duckParts(center: Vec3): BufferGeometry[] {
  const [x, y, z] = center;
  const body = ellipsoidPart([0.027, 0.018, 0.021], 14);
  body.translate(x, y + 0.018, z);
  const beak = cylinderPart(0.0018, 0.0052, 0.011, [x - 0.03, y + 0.0385, z], 8, [0, 0, Math.PI / 2]);
  return [
    ...tint(
      [body, spherePart(0.0135, [x - 0.015, y + 0.041, z], 14), spherePart(0.0075, [x + 0.026, y + 0.027, z], 8)],
      INK.duck,
    ),
    paint(beak, INK.beak),
    ...tint(
      [spherePart(0.0022, [x - 0.0255, y + 0.0455, z + 0.0065], 6), spherePart(0.0022, [x - 0.0255, y + 0.0455, z - 0.0065], 6)],
      INK.plastic,
    ),
  ];
}

/** Vertex-coloured parts: both frames, the shelf and what stands on it. */
export function wallPaintedParts(): BufferGeometry[] {
  const { bookendZ, stackCenterZ, stackTop, freeZ } = arrangeShelf();
  const shelfEnd = SHELF.center[2] + SHELF.length / 2;
  const board = place(
    slabPart(SHELF.depth, SHELF.length, SHELF.thickness, 0.008, 0.003),
    SHELF.center,
  );
  const bookend = [
    boxPart([0.11, 0.125, BOOKEND_THICKNESS], [SPINE_X + 0.065, SHELF_TOP + 0.0625, bookendZ + BOOKEND_THICKNESS / 2]),
    boxPart([0.11, 0.002, 0.016], [SPINE_X + 0.065, SHELF_TOP + 0.001, bookendZ + BOOKEND_THICKNESS + 0.008]),
  ];
  return [
    ...frameParts(FRAMES.portrait.center, FRAMES.portrait.size, FRAMES.portrait.wall),
    ...frameParts(FRAMES.print.center, FRAMES.print.size, FRAMES.print.wall),
    paint(board, INK.shelf),
    ...tint(bookend, INK.iron),
    ...duckParts([SPINE_X + 0.07, stackTop, stackCenterZ]),
    ...succulentParts([SPINE_X + 0.075, SHELF_TOP, (freeZ + shelfEnd) / 2]),
  ];
}

/**
 * One book as a box whose faces sample the atlas: the spine (facing -X) its
 * own strip, the covers a point of plain cloth, the other three the page
 * edges. A lying book is turned so the title reads left to right.
 */
function bookPart({ index, center, flat }: BookPlacement): BufferGeometry {
  const book = BOOKS[index]!;
  const box = new BoxGeometry(book.depth, book.height, book.thickness);
  const uv = box.getAttribute("uv");
  const spine = rectUv(spineRect(index), 2);
  const pages = rectUv(PAGES_RECT, 2);
  const [coverU, coverV] = coverUv(index);
  // BoxGeometry lists four vertices per face in the order +X -X +Y -Y +Z -Z.
  for (let i = 0; i < uv.count; i++) {
    const face = Math.floor(i / 4);
    const u = uv.getX(i);
    const v = uv.getY(i);
    if (face === 1) uv.setXY(i, lerp(spine[0], spine[2], u), lerp(spine[1], spine[3], v));
    else if (face >= 4) uv.setXY(i, coverU, coverV);
    else uv.setXY(i, lerp(pages[0], pages[2], u), lerp(pages[1], pages[3], v));
  }
  uv.needsUpdate = true;
  if (flat) box.rotateX(-Math.PI / 2);
  return box.translate(center[0], center[1], center[2]);
}

/** Atlas-textured parts: the brand print in its frame and the six books. */
export function wallAtlasParts(): BufferGeometry[] {
  const [width, height] = frameOpening(FRAMES.print.size);
  const print = mapUv(new PlaneGeometry(width, height), rectUv(PRINT_RECT));
  print.translate(0, 0, PICTURE_OFFSET);
  return [
    onWall(print, FRAMES.print.center, FRAMES.print.wall),
    ...arrangeShelf().books.map(bookPart),
  ];
}
