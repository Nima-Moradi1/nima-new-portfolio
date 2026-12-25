/**
 * The books on the wall shelf: which they are and where each one sits.
 * Pure data and arithmetic, so the arrangement is unit-tested.
 *
 * Four stand upright against a bookend, two lie in a stack next to it. The
 * spines face into the room and carry technologies he works with; they are
 * proper names, so nothing here needs translating.
 */

import { SHELF, type Vec3 } from "../layout";
import { PALETTES, TOKENS } from "../palette";

export type Book = {
  /** Title on the spine. */
  label: string;
  /** Cover cloth and the colour printed on it, from the site palette. */
  cover: string;
  ink: string;
  /** Spine width, height of the block and its depth (spine to fore-edge). */
  thickness: number;
  height: number;
  depth: number;
};

const natural = PALETTES.dark.colors;
const token = TOKENS.dark;

export const BOOKS: readonly Book[] = [
  { label: "React", cover: natural.trousers, ink: token.paper, thickness: 0.034, height: 0.2, depth: 0.15 },
  { label: "Next.js", cover: token.ink, ink: token.paper, thickness: 0.03, height: 0.186, depth: 0.142 },
  { label: "Flutter", cover: token.paper, ink: token.ink, thickness: 0.038, height: 0.208, depth: 0.15 },
  { label: "TypeScript", cover: token.signal, ink: token.ink, thickness: 0.036, height: 0.192, depth: 0.146 },
  { label: "Rust", cover: natural.terracotta, ink: token.paper, thickness: 0.036, height: 0.205, depth: 0.15 },
  { label: "Go", cover: natural.leafDark, ink: token.paper, thickness: 0.03, height: 0.185, depth: 0.142 },
];

/** The first books stand upright; the rest lie in the stack. */
export const UPRIGHT_COUNT = 4;
/** Y of the surface the books stand on. */
export const SHELF_TOP = SHELF.center[1] + SHELF.thickness / 2;
/** X of the spines, set back a little from the front edge of the board. */
export const SPINE_X = SHELF.center[0] - SHELF.depth / 2 + 0.014;
export const BOOKEND_THICKNESS = 0.003;

const FIRST_Z = SHELF.center[2] - SHELF.length / 2 + 0.03;
const STACK_GAP = 0.022;

export type BookPlacement = {
  /** Index into BOOKS. */
  index: number;
  /** Centre of the book's bounding box. */
  center: Vec3;
  /** True for a book lying on its side with the spine still facing out. */
  flat: boolean;
};

export type ShelfArrangement = {
  books: BookPlacement[];
  /** Z where the bookend plate starts (it is BOOKEND_THICKNESS thick). */
  bookendZ: number;
  /** Centre line and top of the stack of lying books. */
  stackCenterZ: number;
  stackTop: number;
  /** Z from which the board is free for the small objects. */
  freeZ: number;
};

export function arrangeShelf(): ShelfArrangement {
  const books: BookPlacement[] = [];
  let z = FIRST_Z;
  for (let index = 0; index < UPRIGHT_COUNT; index++) {
    const book = BOOKS[index]!;
    books.push({
      index,
      center: [SPINE_X + book.depth / 2, SHELF_TOP + book.height / 2, z + book.thickness / 2],
      flat: false,
    });
    z += book.thickness;
  }
  const bookendZ = z;
  const stackStart = bookendZ + BOOKEND_THICKNESS + STACK_GAP;
  const lying = BOOKS.slice(UPRIGHT_COUNT);
  const longest = Math.max(...lying.map((book) => book.height));
  const stackCenterZ = stackStart + longest / 2;
  let y = SHELF_TOP;
  lying.forEach((book, offset) => {
    books.push({
      index: UPRIGHT_COUNT + offset,
      center: [SPINE_X + book.depth / 2, y + book.thickness / 2, stackCenterZ],
      flat: true,
    });
    y += book.thickness;
  });
  return { books, bookendZ, stackCenterZ, stackTop: y, freeZ: stackStart + longest };
}
