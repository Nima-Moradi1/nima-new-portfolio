/**
 * Layout of the props atlas: one 1024 x 512 canvas that carries the brand
 * print, the six book spines, the phone's app screen and the page edges, so
 * everything printed in the room costs one texture and one draw call.
 *
 *   +-----------------+--+--+--+--+--+--+------+
 *   |                 |  |  |  |  |  |  | phone|
 *   |      print      | spines (one per | -----+
 *   |    512 x 512    |  book, 64 wide) | pages|
 *   +-----------------+--+--+--+--+--+--+------+
 *
 * Pure numbers (no three.js, no canvas), so it is unit-tested.
 */

import { BOOKS } from "./books";

/** A rectangle of the canvas in pixels, origin top left. */
export type Rect = {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
};

/** A box in texture space: u0, v0 (bottom left), u1, v1 (top right). */
export type UvBox = readonly [u0: number, v0: number, u1: number, v1: number];

export const ATLAS_WIDTH = 1024;
export const ATLAS_HEIGHT = 512;

export const PRINT_RECT: Rect = { x: 0, y: 0, width: 512, height: 512 };

export const SPINE_WIDTH = 64;
/** Plain cover cloth at the head of each spine; the covers sample it. */
export const SPINE_PLAIN_BAND = 28;
const SPINES_X = PRINT_RECT.width;

/**
 * The spine of book `index`. Its height follows the book's proportions, so
 * a texel is square on the book and the title is not stretched.
 */
export function spineRect(index: number): Rect {
  const book = BOOKS[index];
  if (!book) throw new RangeError(`There is no book ${index}`);
  return {
    x: SPINES_X + index * SPINE_WIDTH,
    y: 0,
    width: SPINE_WIDTH,
    height: Math.min(
      ATLAS_HEIGHT,
      Math.round((SPINE_WIDTH * book.height) / book.thickness),
    ),
  };
}

export const PHONE_RECT: Rect = { x: 896, y: 0, width: 128, height: 272 };
export const PAGES_RECT: Rect = { x: 896, y: 288, width: 128, height: 96 };

/**
 * Texture coordinates of a rectangle. Canvas rows run downwards and texture
 * rows upwards, so v is flipped. `inset` (pixels) keeps the neighbouring
 * rectangle from bleeding in when the texture is filtered.
 */
export function rectUv(rect: Rect, inset = 0.5): UvBox {
  return [
    (rect.x + inset) / ATLAS_WIDTH,
    1 - (rect.y + rect.height - inset) / ATLAS_HEIGHT,
    (rect.x + rect.width - inset) / ATLAS_WIDTH,
    1 - (rect.y + inset) / ATLAS_HEIGHT,
  ];
}

/** One point of plain cover cloth of book `index`, for its flat faces. */
export function coverUv(index: number): readonly [u: number, v: number] {
  const rect = spineRect(index);
  return [
    (rect.x + rect.width / 2) / ATLAS_WIDTH,
    1 - (rect.y + SPINE_PLAIN_BAND / 2) / ATLAS_HEIGHT,
  ];
}
