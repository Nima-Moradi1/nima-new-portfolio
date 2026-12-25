import { describe, expect, it } from "vitest";
import { DESK, FRAMES, PROPS, ROOM, SHELF } from "@/components/three/scene/layout";
import {
  ATLAS_HEIGHT,
  ATLAS_WIDTH,
  PAGES_RECT,
  PHONE_RECT,
  PRINT_RECT,
  SPINE_PLAIN_BAND,
  coverUv,
  rectUv,
  spineRect,
  type Rect,
} from "@/components/three/scene/props/atlas";
import {
  BOOKS,
  SHELF_TOP,
  SPINE_X,
  UPRIGHT_COUNT,
  arrangeShelf,
} from "@/components/three/scene/props/books";
import { coverCrop } from "@/components/three/scene/props/framing";

const spines = BOOKS.map((_, index) => spineRect(index));
const rects: Rect[] = [PRINT_RECT, PHONE_RECT, PAGES_RECT, ...spines];

function overlap(a: Rect, b: Rect) {
  return (
    a.x < b.x + b.width &&
    b.x < a.x + a.width &&
    a.y < b.y + b.height &&
    b.y < a.y + a.height
  );
}

describe("props atlas", () => {
  it("keeps every rectangle on the canvas and apart from the others", () => {
    for (const rect of rects) {
      expect(rect.x).toBeGreaterThanOrEqual(0);
      expect(rect.y).toBeGreaterThanOrEqual(0);
      expect(rect.x + rect.width).toBeLessThanOrEqual(ATLAS_WIDTH);
      expect(rect.y + rect.height).toBeLessThanOrEqual(ATLAS_HEIGHT);
    }
    for (let a = 0; a < rects.length; a++) {
      for (let b = a + 1; b < rects.length; b++) {
        expect(overlap(rects[a]!, rects[b]!)).toBe(false);
      }
    }
  });

  it("gives each spine the proportions of its book, so titles are not stretched", () => {
    BOOKS.forEach((book, index) => {
      const rect = spines[index]!;
      expect(rect.height / rect.width).toBeCloseTo(book.height / book.thickness, 1);
      // Room for the plain band, both rules and a title.
      expect(rect.height).toBeGreaterThan(SPINE_PLAIN_BAND + 200);
    });
  });

  it("flips rows into texture space and stays inside the rectangle", () => {
    const [u0, v0, u1, v1] = rectUv(PHONE_RECT, 0);
    expect(u0).toBeCloseTo(PHONE_RECT.x / ATLAS_WIDTH, 6);
    expect(u1).toBeCloseTo((PHONE_RECT.x + PHONE_RECT.width) / ATLAS_WIDTH, 6);
    expect(v1).toBeCloseTo(1 - PHONE_RECT.y / ATLAS_HEIGHT, 6);
    expect(v0).toBeCloseTo(1 - (PHONE_RECT.y + PHONE_RECT.height) / ATLAS_HEIGHT, 6);
    const inset = rectUv(PHONE_RECT, 2);
    expect(inset[0]).toBeGreaterThan(u0);
    expect(inset[3]).toBeLessThan(v1);
  });

  it("samples the covers from the plain band of their own spine", () => {
    BOOKS.forEach((_, index) => {
      const rect = spines[index]!;
      const [u, v] = coverUv(index);
      const x = u * ATLAS_WIDTH;
      const y = (1 - v) * ATLAS_HEIGHT;
      expect(x).toBeGreaterThan(rect.x);
      expect(x).toBeLessThan(rect.x + rect.width);
      expect(y).toBeGreaterThan(rect.y);
      expect(y).toBeLessThan(rect.y + SPINE_PLAIN_BAND);
    });
    expect(() => spineRect(BOOKS.length)).toThrow(RangeError);
  });
});

describe("books on the shelf", () => {
  const shelfStart = SHELF.center[2] - SHELF.length / 2;
  const shelfEnd = SHELF.center[2] + SHELF.length / 2;
  const arrangement = arrangeShelf();

  it("carries the six technologies on the spines", () => {
    expect(BOOKS.map((book) => book.label)).toEqual([
      "React",
      "Next.js",
      "Flutter",
      "TypeScript",
      "Rust",
      "Go",
    ]);
  });

  it("stands the upright books side by side on the board", () => {
    const upright = arrangement.books.filter((placed) => !placed.flat);
    expect(upright).toHaveLength(UPRIGHT_COUNT);
    let previousEnd = shelfStart;
    for (const placed of upright) {
      const book = BOOKS[placed.index]!;
      const start = placed.center[2] - book.thickness / 2;
      expect(start).toBeGreaterThanOrEqual(previousEnd - 1e-9);
      expect(placed.center[1] - book.height / 2).toBeCloseTo(SHELF_TOP, 6);
      previousEnd = start + book.thickness;
    }
    expect(previousEnd).toBeCloseTo(arrangement.bookendZ, 6);
  });

  it("stacks the lying books on each other, clear of the bookend", () => {
    const lying = arrangement.books.filter((placed) => placed.flat);
    expect(lying).toHaveLength(BOOKS.length - UPRIGHT_COUNT);
    let top = SHELF_TOP;
    for (const placed of lying) {
      const book = BOOKS[placed.index]!;
      expect(placed.center[1] - book.thickness / 2).toBeCloseTo(top, 6);
      expect(placed.center[2] - book.height / 2).toBeGreaterThan(arrangement.bookendZ);
      expect(placed.center[2] + book.height / 2).toBeLessThanOrEqual(arrangement.freeZ + 1e-9);
      top += book.thickness;
    }
    expect(arrangement.stackTop).toBeCloseTo(top, 6);
  });

  it("keeps everything on the board and off the wall", () => {
    for (const placed of arrangement.books) {
      const book = BOOKS[placed.index]!;
      expect(placed.center[0] - book.depth / 2).toBeCloseTo(SPINE_X, 6);
      expect(SPINE_X).toBeGreaterThan(SHELF.center[0] - SHELF.depth / 2);
      expect(placed.center[0] + book.depth / 2).toBeLessThan(ROOM.sideWallX);
    }
    // The succulent still fits between the stack and the end of the board.
    expect(shelfEnd - arrangement.freeZ).toBeGreaterThan(0.1);
  });
});

describe("photo framing", () => {
  it("crops a square photo sideways for a portrait opening, around the focus", () => {
    const crop = coverCrop(1, 0.75, 0.62);
    expect(crop.repeatX).toBeCloseTo(0.75, 6);
    expect(crop.repeatY).toBe(1);
    expect(crop.offsetX).toBeCloseTo(0.245, 6);
    expect(crop.offsetY).toBe(0);
  });

  it("never shows anything outside the photo", () => {
    for (const focus of [-1, 0, 0.5, 1, 2]) {
      const tall = coverCrop(1.5, 0.75, focus);
      expect(tall.offsetX).toBeGreaterThanOrEqual(0);
      expect(tall.offsetX + tall.repeatX).toBeLessThanOrEqual(1 + 1e-9);
      const wide = coverCrop(0.7, 1.6, 0.5, focus);
      expect(wide.repeatX).toBe(1);
      expect(wide.offsetY).toBeGreaterThanOrEqual(0);
      expect(wide.offsetY + wide.repeatY).toBeLessThanOrEqual(1 + 1e-9);
    }
  });
});

describe("layout the props rely on", () => {
  it("leaves the wall between the portrait and the shelf free", () => {
    const portraitEnd = FRAMES.portrait.center[2] + FRAMES.portrait.size[0] / 2;
    expect(portraitEnd).toBeLessThan(SHELF.center[2] - SHELF.length / 2);
  });

  it("hangs the headphones outside the end of the desk top, below it", () => {
    expect(PROPS.headphones[0]).toBeLessThan(DESK.center[0] - DESK.size[0] / 2);
    expect(PROPS.headphones[1]).toBeLessThan(DESK.center[1] - DESK.size[1] / 2);
  });
});
