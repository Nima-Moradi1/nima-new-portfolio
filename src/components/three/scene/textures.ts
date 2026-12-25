/**
 * Procedural textures painted once on 2D canvases: no image downloads.
 *
 * The maps are near-white on average with tonal variation only, so the
 * palette colour of the material (which multiplies the map) stays in charge
 * of the hue and can be tweened with the theme.
 */

import {
  CanvasTexture,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  SRGBColorSpace,
} from "three";
import { createRandom } from "./math";

function createCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("2D canvas is unavailable");
  return { canvas, context };
}

function finish(canvas: HTMLCanvasElement, anisotropy: number) {
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.anisotropy = anisotropy;
  return texture;
}

function grey(level: number, warmth = 0): string {
  const value = Math.round(Math.min(255, Math.max(0, level)));
  const red = Math.min(255, value + warmth);
  const blue = Math.max(0, value - warmth);
  return `rgb(${red}, ${value}, ${blue})`;
}

/** Metres of floor covered by one repeat of the plank texture. */
export const PLANK_TILE_METRES = 2.4;

/**
 * Floor boards running along the texture's U axis, with staggered joints,
 * per-board tone and fine grain. One tile covers PLANK_TILE_METRES.
 */
export function createPlankTexture(anisotropy = 4): CanvasTexture {
  const size = 1024;
  const { canvas, context } = createCanvas(size, size);
  const random = createRandom(0xf100d);
  const rows = 16;
  const rowHeight = size / rows;
  context.fillStyle = grey(214);
  context.fillRect(0, 0, size, size);

  for (let row = 0; row < rows; row++) {
    const top = row * rowHeight;
    let x = -random() * 300;
    while (x < size) {
      const length = 260 + random() * 360;
      context.fillStyle = grey(196 + random() * 46, random() * 7 - 2);
      context.fillRect(x, top, length, rowHeight);
      // Grain: faint streaks along the board.
      for (let streak = 0; streak < 9; streak++) {
        const y = top + 3 + random() * (rowHeight - 6);
        context.strokeStyle = `rgba(70, 50, 30, ${0.03 + random() * 0.06})`;
        context.lineWidth = 0.6 + random() * 1.2;
        context.beginPath();
        context.moveTo(x, y);
        context.bezierCurveTo(
          x + length * 0.3,
          y + random() * 5 - 2.5,
          x + length * 0.7,
          y + random() * 5 - 2.5,
          x + length,
          y + random() * 3 - 1.5,
        );
        context.stroke();
      }
      // Butt joint at the end of the board.
      context.fillStyle = "rgba(40, 28, 18, 0.55)";
      context.fillRect(x + length - 1.5, top, 1.5, rowHeight);
      x += length;
    }
    // Seam between rows, drawn on both tile edges so the repeat is seamless.
    context.fillStyle = "rgba(40, 28, 18, 0.5)";
    context.fillRect(0, top, size, 1.6);
  }
  return finish(canvas, anisotropy);
}

/** Long flowing grain for the desk top; tiles along U. */
export function createGrainTexture(anisotropy = 4): CanvasTexture {
  const width = 1024;
  const height = 512;
  const { canvas, context } = createCanvas(width, height);
  const random = createRandom(0x9ea1);
  context.fillStyle = grey(222, 3);
  context.fillRect(0, 0, width, height);

  for (let band = 0; band < 7; band++) {
    const y = random() * height;
    const gradient = context.createLinearGradient(0, y - 40, 0, y + 40);
    gradient.addColorStop(0, "rgba(90, 60, 35, 0)");
    gradient.addColorStop(0.5, `rgba(90, 60, 35, ${0.06 + random() * 0.07})`);
    gradient.addColorStop(1, "rgba(90, 60, 35, 0)");
    context.fillStyle = gradient;
    context.fillRect(0, y - 40, width, 80);
  }
  for (let line = 0; line < 150; line++) {
    const y = random() * height;
    const wobble = 2 + random() * 7;
    const phase = random() * Math.PI * 2;
    // Whole periods across the width keep the left and right edges aligned.
    const periods = 1 + Math.floor(random() * 3);
    context.strokeStyle = `rgba(60, 38, 20, ${0.04 + random() * 0.1})`;
    context.lineWidth = 0.5 + random() * 1.4;
    context.beginPath();
    for (let x = 0; x <= width; x += 16) {
      const offset =
        Math.sin((x / width) * Math.PI * 2 * periods + phase) * wobble;
      if (x === 0) context.moveTo(x, y + offset);
      else context.lineTo(x, y + offset);
    }
    context.stroke();
  }
  return finish(canvas, anisotropy);
}

/**
 * Clay with thin diagonal coral pinstripes: the mark of a scaffold
 * placeholder. Calm enough that the room's light can still be judged, and
 * unmistakable next to finished materials. Anything still wearing this
 * texture has not been replaced by its real module yet.
 */
export function createPlaceholderTexture(): CanvasTexture {
  const size = 64;
  const { canvas, context } = createCanvas(size, size);
  context.fillStyle = "#b7b2a8";
  context.fillRect(0, 0, size, size);
  context.strokeStyle = "#e0705a";
  context.lineWidth = 5;
  for (let offset = -size; offset <= size * 2; offset += 32) {
    context.beginPath();
    context.moveTo(offset, size);
    context.lineTo(offset + size, 0);
    context.stroke();
  }
  return finish(canvas, 1);
}
