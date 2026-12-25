/**
 * Layout of the editor on the monitor's canvas, and the decision of how
 * much of it to repaint. Pure numbers: the painter draws what this says.
 *
 * The type is as large as MAX_COLUMNS allows: the screen is small in the
 * panel and seen at an angle, so every pixel of glyph width counts. The
 * gutter is set in a smaller size for the same reason.
 */

import { MAX_COLUMNS, VISIBLE_LINES } from "../snippets";
import { smoothstep } from "../math";

export const CANVAS_WIDTH = 1024;
export const CANVAS_HEIGHT = 640;

export const TAB_HEIGHT = 62;
export const STATUS_HEIGHT = 46;
export const CODE_TOP = TAB_HEIGHT;
export const CODE_HEIGHT = CANVAS_HEIGHT - TAB_HEIGHT - STATUS_HEIGHT;
export const CODE_PADDING_Y = 10;
export const LINE_HEIGHT = Math.floor(
  (CODE_HEIGHT - CODE_PADDING_Y * 2) / VISIBLE_LINES,
);
/** Line numbers live left of this x; code starts here. */
export const CODE_LEFT = 64;
/** Air between the longest line and the bezel. */
export const CODE_RIGHT_PADDING = 20;

/** Steps of the fade that clears the buffer before the next file. */
export const FADE_STEPS = 8;

/**
 * The largest whole font size at which MAX_COLUMNS characters fit, given how
 * wide one character is per pixel of font size (0.6 for most monospace
 * faces). Measured at runtime, so a fallback face can never clip a line.
 */
export function fitFontSize(advancePerPixel: number): number {
  const byWidth =
    (CANVAS_WIDTH - CODE_LEFT - CODE_RIGHT_PADDING) /
    (MAX_COLUMNS * advancePerPixel);
  return Math.floor(Math.min(byWidth, LINE_HEIGHT * 0.74));
}

/** Top of `row` on the canvas when `scrollPx` pixels are scrolled away. */
export function rowTop(row: number, scrollPx: number): number {
  return CODE_TOP + CODE_PADDING_Y + row * LINE_HEIGHT - scrollPx;
}

/** Whole pixels: a sub-pixel scroll step would repaint for nothing. */
export function scrollPixels(scrollOffset: number): number {
  return Math.round(scrollOffset * LINE_HEIGHT);
}

/** Rows that are at least partly inside the code area: [first, last]. */
export function visibleRows(scrollPx: number): readonly [number, number] {
  const first = Math.floor((scrollPx - CODE_PADDING_Y) / LINE_HEIGHT);
  const last = Math.floor(
    (scrollPx + CODE_HEIGHT - CODE_PADDING_Y - 1) / LINE_HEIGHT,
  );
  return [Math.max(0, first), last];
}

/**
 * 0 while code is shown; rises to FADE_STEPS over the transition so the
 * finished file clears before the next one is typed.
 */
export function fadeStep(phase: string, phaseProgress: number): number {
  if (phase !== "transition") return 0;
  return Math.round(smoothstep(0.3, 0.95, phaseProgress) * FADE_STEPS);
}

/** Everything the picture on the canvas depends on. */
export type EditorSnapshot = {
  revision: number;
  snippetIndex: number;
  cursorRow: number;
  scrollPx: number;
  fade: number;
  dark: boolean;
  family: string;
};

export type RepaintPlan =
  | { readonly kind: "none" }
  | { readonly kind: "full" }
  | { readonly kind: "rows"; readonly from: number; readonly to: number };

const NONE: RepaintPlan = { kind: "none" };
const FULL: RepaintPlan = { kind: "full" };
/** Reused: a keystroke must not allocate. Read it before the next call. */
const rows = { kind: "rows" as const, from: 0, to: 0 };

/**
 * A keystroke only changes the line the cursor was on and the line it is on
 * now, so only those rows are repainted. Anything that moves or recolours
 * the whole buffer (another file, a scroll step, the fade, the theme, the
 * web font arriving) repaints everything.
 */
export function planRepaint(
  previous: EditorSnapshot | null,
  next: EditorSnapshot,
): RepaintPlan {
  if (
    !previous ||
    previous.snippetIndex !== next.snippetIndex ||
    previous.scrollPx !== next.scrollPx ||
    previous.fade !== next.fade ||
    previous.dark !== next.dark ||
    previous.family !== next.family
  ) {
    return FULL;
  }
  if (previous.revision === next.revision) return NONE;
  rows.from = Math.min(previous.cursorRow, next.cursorRow);
  rows.to = Math.max(previous.cursorRow, next.cursorRow);
  return rows;
}
