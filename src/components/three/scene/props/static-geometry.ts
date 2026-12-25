/**
 * The two merged meshes that hold every static prop:
 *
 * - `buildPaintedProps`: vertex-coloured, drawn with `materials.painted`
 *   (frames, shelf, small objects, phone, notebook, pen, headphones, easel,
 *   plant).
 * - `buildAtlasProps`: textured from the props atlas (the print, the books).
 *
 * Two draw calls for some forty objects; the builders live next to the
 * things they build (wall-objects, desk-objects, plant).
 */

import type { BufferGeometry } from "three";
import { mergeParts } from "../geometry";
import { deskPaintedParts } from "./desk-objects";
import { plantParts } from "./plant";
import { wallAtlasParts, wallPaintedParts } from "./wall-objects";

export function buildPaintedProps(): BufferGeometry {
  return mergeParts([...wallPaintedParts(), ...deskPaintedParts(), ...plantParts()]);
}

export function buildAtlasProps(): BufferGeometry {
  return mergeParts(wallAtlasParts());
}
