/**
 * Paints the props atlas (see atlas.ts for the layout): the abstract brand
 * print, six book spines, the phone's app screen and the page edges.
 *
 * Everything is drawn from the site tokens, so the print on the wall is made
 * of the same ink, paper and lime as the page around the scene. The phone
 * screen is deliberately wordless (bars and rings) and the spines carry
 * proper names only, so nothing here needs translating.
 */

import { TOKENS } from "../palette";
import { createRandom } from "../math";
import {
  ATLAS_HEIGHT,
  ATLAS_WIDTH,
  PAGES_RECT,
  PHONE_RECT,
  PRINT_RECT,
  SPINE_PLAIN_BAND,
  spineRect,
  type Rect,
} from "./atlas";
import { BOOKS } from "./books";

const { ink, paper, signal, surface, surfaceLift, muted } = TOKENS.dark;

type Context = CanvasRenderingContext2D;

function roundedRect(context: Context, x: number, y: number, w: number, h: number, r: number) {
  context.beginPath();
  context.roundRect(x, y, w, h, r);
  context.fill();
}

/** Bold geometry on paper: rings, one lime disc, a dot grid and two rules. */
function paintPrint(context: Context, rect: Rect) {
  const { x, y, width: size } = rect;
  context.save();
  context.beginPath();
  context.rect(x, y, size, size);
  context.clip();
  context.fillStyle = paper;
  context.fillRect(x, y, size, size);

  // Quarter rings growing out of the lower left corner.
  context.strokeStyle = ink;
  context.lineWidth = size * 0.043;
  for (let ring = 0; ring < 4; ring++) {
    context.beginPath();
    context.arc(x, y + size, size * (0.29 + ring * 0.127), -Math.PI / 2, 0);
    context.stroke();
  }

  // The one accent: a lime disc, with an ink disc tucked behind its edge.
  context.fillStyle = ink;
  context.beginPath();
  context.arc(x + size * 0.83, y + size * 0.4, size * 0.07, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = signal;
  context.beginPath();
  context.arc(x + size * 0.68, y + size * 0.28, size * 0.17, 0, Math.PI * 2);
  context.fill();

  // Dot grid in the lower right corner.
  context.fillStyle = ink;
  for (let row = 0; row < 4; row++) {
    for (let column = 0; column < 4; column++) {
      context.beginPath();
      context.arc(
        x + size * (0.775 + column * 0.052),
        y + size * (0.775 + row * 0.052),
        size * 0.011,
        0,
        Math.PI * 2,
      );
      context.fill();
    }
  }

  // Two rules, like the caption block of a poster without the caption.
  context.fillRect(x + size * 0.08, y + size * 0.09, size * 0.3, size * 0.012);
  context.fillRect(x + size * 0.08, y + size * 0.125, size * 0.16, size * 0.012);
  context.restore();
}

/** One upright spine: cover cloth, two rules, the title and a small mark. */
function paintSpine(context: Context, index: number, family: string) {
  const book = BOOKS[index]!;
  const { x, y, width, height } = spineRect(index);
  context.fillStyle = book.cover;
  context.fillRect(x, y, width, height);

  context.fillStyle = book.ink;
  context.globalAlpha = 0.75;
  context.fillRect(x + 8, y + SPINE_PLAIN_BAND + 12, width - 16, 3);
  context.fillRect(x + 8, y + height - 64, width - 16, 3);
  context.globalAlpha = 1;
  context.beginPath();
  context.arc(x + width / 2, y + height - 34, 9, 0, Math.PI * 2);
  context.fill();

  // Titles read top to bottom, the way English spines do.
  context.save();
  context.translate(x + width / 2, y + (SPINE_PLAIN_BAND + 12 + height - 64) / 2);
  context.rotate(Math.PI / 2);
  context.textAlign = "center";
  context.textBaseline = "middle";
  let size = 34;
  const room = height - 64 - SPINE_PLAIN_BAND - 12 - 40;
  context.font = `600 ${size}px ${family}`;
  const measured = context.measureText(book.label).width;
  if (measured > room) size = Math.floor((size * room) / measured);
  context.font = `600 ${size}px ${family}`;
  context.fillText(book.label, 0, 2);
  context.restore();
}

/** A calm, wordless app screen: a progress ring, a few rows, a tab bar. */
function paintPhone(context: Context, rect: Rect) {
  const { x, y, width, height } = rect;
  context.fillStyle = ink;
  context.fillRect(x, y, width, height);

  // Status bar.
  context.fillStyle = muted;
  roundedRect(context, x + 12, y + 10, 22, 5, 2.5);
  roundedRect(context, x + width - 34, y + 10, 22, 5, 2.5);

  // Summary card with a progress ring.
  context.fillStyle = surfaceLift;
  roundedRect(context, x + 9, y + 26, width - 18, 74, 12);
  context.lineWidth = 8;
  context.lineCap = "round";
  context.strokeStyle = surface;
  context.beginPath();
  context.arc(x + 40, y + 63, 20, 0, Math.PI * 2);
  context.stroke();
  context.strokeStyle = signal;
  context.beginPath();
  context.arc(x + 40, y + 63, 20, -Math.PI / 2, Math.PI * 0.95);
  context.stroke();
  context.lineCap = "butt";
  context.fillStyle = paper;
  roundedRect(context, x + 72, y + 48, 40, 8, 4);
  context.fillStyle = muted;
  roundedRect(context, x + 72, y + 64, 28, 6, 3);
  roundedRect(context, x + 72, y + 76, 34, 6, 3);

  // Three list rows.
  for (let row = 0; row < 3; row++) {
    const top = y + 110 + row * 40;
    context.fillStyle = surface;
    roundedRect(context, x + 9, top, width - 18, 32, 9);
    context.fillStyle = row === 0 ? signal : muted;
    context.beginPath();
    context.arc(x + 25, top + 16, 6, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = paper;
    roundedRect(context, x + 40, top + 9, 46 - row * 8, 6, 3);
    context.fillStyle = muted;
    roundedRect(context, x + 40, top + 19, 62 - row * 6, 5, 2.5);
  }

  // Tab bar.
  context.fillStyle = surfaceLift;
  context.fillRect(x, y + height - 36, width, 36);
  for (let tab = 0; tab < 4; tab++) {
    context.fillStyle = tab === 0 ? signal : muted;
    roundedRect(context, x + 17 + tab * 28, y + height - 24, 12, 12, 4);
  }
}

/** The cut edge of a book block: paper with faint, uneven page lines. */
function paintPages(context: Context, rect: Rect) {
  const random = createRandom(0xb00c);
  context.fillStyle = paper;
  context.fillRect(rect.x, rect.y, rect.width, rect.height);
  for (let line = rect.y + 2; line < rect.y + rect.height; line += 3) {
    context.fillStyle = `rgba(60, 54, 44, ${0.05 + random() * 0.09})`;
    context.fillRect(rect.x, line, rect.width, 1);
  }
}

/** Paint the whole atlas. `family` is a canvas font-family string. */
export function paintAtlas(canvas: HTMLCanvasElement, family: string) {
  const context = canvas.getContext("2d");
  if (!context) throw new Error("2D canvas is unavailable");
  context.fillStyle = paper;
  context.fillRect(0, 0, ATLAS_WIDTH, ATLAS_HEIGHT);
  paintPrint(context, PRINT_RECT);
  for (let index = 0; index < BOOKS.length; index++) {
    paintSpine(context, index, family);
  }
  paintPhone(context, PHONE_RECT);
  paintPages(context, PAGES_RECT);
}
