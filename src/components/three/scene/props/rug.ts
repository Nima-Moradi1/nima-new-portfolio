/**
 * The rug: a rounded slab under the desk and the chair, with a woven
 * texture. The map is near white (weave, an inset border, a faint centre
 * field), so the palette's rug colour stays in charge of the hue and tweens
 * with the theme.
 */

import { CanvasTexture, LinearMipmapLinearFilter, SRGBColorSpace, type BufferGeometry } from "three";
import { place, slabPart } from "../geometry";
import { PROPS } from "../layout";
import { createRandom } from "../math";

const THICKNESS = 0.008;

export function buildRug(): BufferGeometry {
  const [width, depth] = PROPS.rugSize;
  return place(slabPart(width, depth, THICKNESS, 0.05, 0.002), PROPS.rug);
}

export function createRugTexture(anisotropy: number): CanvasTexture {
  const [width, depth] = PROPS.rugSize;
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = Math.round((512 * depth) / width);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("2D canvas is unavailable");
  const { width: w, height: h } = canvas;
  const random = createRandom(0x7e9);
  context.fillStyle = "rgb(236, 236, 236)";
  context.fillRect(0, 0, w, h);
  // Weave: uneven rows of thread, then the odd slub across them.
  for (let row = 0; row < h; row += 2) {
    context.fillStyle = `rgba(0, 0, 0, ${0.02 + random() * 0.07})`;
    context.fillRect(0, row, w, 1);
  }
  for (let slub = 0; slub < 260; slub++) {
    context.fillStyle = `rgba(255, 255, 255, ${0.1 + random() * 0.25})`;
    context.fillRect(random() * w, random() * h, 6 + random() * 22, 1);
  }
  // A darker field inside two border lines.
  const inset = Math.round(w * 0.045);
  context.fillStyle = "rgba(0, 0, 0, 0.1)";
  context.fillRect(inset * 2, inset * 2, w - inset * 4, h - inset * 4);
  context.strokeStyle = "rgba(0, 0, 0, 0.42)";
  context.lineWidth = 3;
  context.strokeRect(inset, inset, w - inset * 2, h - inset * 2);
  context.lineWidth = 1.5;
  context.strokeRect(inset * 1.5, inset * 1.5, w - inset * 3, h - inset * 3);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.anisotropy = anisotropy;
  return texture;
}
