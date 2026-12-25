/**
 * The legend atlas of the keyboard: every key's print in one texture.
 *
 * The caps are a single instanced draw call, so a key cannot have its own
 * texture. Instead each key owns one square cell of a grid, the cap shader
 * looks up "its" cell (see keyboard-material.ts) and reads the red channel
 * as ink coverage. A cell covers the footprint of a 1u cap; wider keys show
 * it in their centre.
 *
 * The planning half of this file (`atlasCell`, `keyTone`, `legendFor`) is
 * pure and unit-tested; only the two functions at the bottom touch a canvas.
 */

import {
  CanvasTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  NoColorSpace,
} from "three";
import { KEYS, KEY_COUNT, type KeyDef } from "./key-layout";

/** Cells per side: 9 x 9 = 81 cells for the 75 keys. */
export const ATLAS_COLUMNS = 9;
/** Side of one cell in UV space. */
export const ATLAS_CELL = 1 / ATLAS_COLUMNS;
/** Side of one cell in pixels: enough for a crisp legend in the close-ups. */
export const ATLAS_CELL_PX = 112;
export const ATLAS_SIZE = ATLAS_COLUMNS * ATLAS_CELL_PX;

/** UV of the top-left corner of a key's cell (the texture is not flipped). */
export function atlasCell(index: number): readonly [number, number] {
  return [
    (index % ATLAS_COLUMNS) * ATLAS_CELL,
    Math.floor(index / ATLAS_COLUMNS) * ATLAS_CELL,
  ];
}

export const TONE_ALPHA = 0;
export const TONE_MODIFIER = 1;
export const TONE_ACCENT = 2;
export type KeyTone = typeof TONE_ALPHA | typeof TONE_MODIFIER | typeof TONE_ACCENT;

/** Keys that are not modifiers although they print no single character. */
const ALPHA_IDS = new Set(["space"]);

/**
 * Two-tone caps like a real board: letters, digits and symbols are light,
 * modifiers and the function row a shade darker, and Escape carries the
 * site's one accent colour.
 */
export function keyTone(key: KeyDef): KeyTone {
  if (key.id === "esc") return TONE_ACCENT;
  if (ALPHA_IDS.has(key.id)) return TONE_ALPHA;
  if (key.row === 0 || key.label.length !== 1) return TONE_MODIFIER;
  return /[⌫⏎⇧]/.test(key.label) ? TONE_MODIFIER : TONE_ALPHA;
}

export type LegendIcon = "backspace" | "enter" | "shift";

export type Legend =
  | { readonly kind: "none" }
  | { readonly kind: "icon"; readonly icon: LegendIcon }
  /** One centred legend: a letter, or a word on a modifier. */
  | { readonly kind: "single"; readonly text: string; readonly size: number }
  /** Shifted character above, plain character below. */
  | { readonly kind: "dual"; readonly upper: string; readonly lower: string };

const ICONS: Readonly<Record<string, LegendIcon>> = {
  "⌫": "backspace",
  "⏎": "enter",
  "⇧": "shift",
};

/** Font sizes as a share of the cell. */
const LETTER_SIZE = 0.46;
const WORD_SIZE = 0.25;
const FUNCTION_SIZE = 0.23;
const DUAL_SIZE = 0.31;

/**
 * What to print on a key. Arrow-like glyphs are drawn as paths, because the
 * site's font has no such characters and a fallback font would differ from
 * one machine to the next.
 */
export function legendFor(key: KeyDef): Legend {
  if (!key.label) return { kind: "none" };
  const icon = ICONS[key.label];
  if (icon) return { kind: "icon", icon };
  if (key.shiftLabel) {
    return { kind: "dual", upper: key.shiftLabel, lower: key.label };
  }
  if (key.row === 0) return { kind: "single", text: key.label, size: FUNCTION_SIZE };
  if (key.label.length > 1) return { kind: "single", text: key.label, size: WORD_SIZE };
  return { kind: "single", text: key.label, size: LETTER_SIZE };
}

/* ------------------------------------------------------------------ */
/* Canvas                                                             */
/* ------------------------------------------------------------------ */

export function createLegendTexture(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = ATLAS_SIZE;
  canvas.height = ATLAS_SIZE;
  const texture = new CanvasTexture(canvas);
  texture.name = "studio-key-legends";
  // Ink coverage, not a colour: keep the numbers as painted.
  texture.colorSpace = NoColorSpace;
  // Canvas row 0 is the far edge of a cap, which the shader calls v = 0.
  texture.flipY = false;
  // At the default view a cap is a few pixels wide: without mipmaps the
  // legends would sparkle while the camera orbits.
  texture.generateMipmaps = true;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.anisotropy = 4;
  return texture;
}

function strokeIcon(
  context: CanvasRenderingContext2D,
  icon: LegendIcon,
  cx: number,
  cy: number,
) {
  const u = ATLAS_CELL_PX / 100;
  context.lineWidth = 5.4 * u;
  context.lineCap = "round";
  context.lineJoin = "round";
  context.beginPath();
  if (icon === "backspace") {
    context.moveTo(cx + 19 * u, cy);
    context.lineTo(cx - 19 * u, cy);
    context.moveTo(cx - 7 * u, cy - 12 * u);
    context.lineTo(cx - 19 * u, cy);
    context.lineTo(cx - 7 * u, cy + 12 * u);
  } else if (icon === "enter") {
    context.moveTo(cx + 17 * u, cy - 13 * u);
    context.lineTo(cx + 17 * u, cy + 5 * u);
    context.lineTo(cx - 17 * u, cy + 5 * u);
    context.moveTo(cx - 6 * u, cy - 6 * u);
    context.lineTo(cx - 17 * u, cy + 5 * u);
    context.lineTo(cx - 6 * u, cy + 16 * u);
  } else {
    context.moveTo(cx, cy - 17 * u);
    context.lineTo(cx + 17 * u, cy + 1 * u);
    context.lineTo(cx + 8 * u, cy + 1 * u);
    context.lineTo(cx + 8 * u, cy + 15 * u);
    context.lineTo(cx - 8 * u, cy + 15 * u);
    context.lineTo(cx - 8 * u, cy + 1 * u);
    context.lineTo(cx - 17 * u, cy + 1 * u);
    context.closePath();
  }
  context.stroke();
}

function paintCell(
  context: CanvasRenderingContext2D,
  key: KeyDef,
  family: string,
) {
  const legend = legendFor(key);
  if (legend.kind === "none") return;
  const cell = ATLAS_CELL_PX;
  const [u, v] = atlasCell(key.index);
  const cx = u * ATLAS_SIZE + cell / 2;
  const cy = v * ATLAS_SIZE + cell / 2;
  if (legend.kind === "icon") {
    strokeIcon(context, legend.icon, cx, cy);
  } else if (legend.kind === "dual") {
    context.font = `600 ${Math.round(cell * DUAL_SIZE)}px ${family}`;
    context.fillText(legend.upper, cx, cy - cell * 0.17);
    context.fillText(legend.lower, cx, cy + cell * 0.2);
  } else {
    const weight = legend.text.length > 1 ? 600 : 500;
    context.font = `${weight} ${Math.round(cell * legend.size)}px ${family}`;
    context.fillText(legend.text, cx, cy + cell * 0.02);
  }
}

/** Paint every legend white on black and schedule the upload. */
export function paintLegendAtlas(texture: CanvasTexture, family: string): void {
  const canvas = texture.image as HTMLCanvasElement;
  const context = canvas.getContext("2d");
  if (!context) return;
  context.fillStyle = "#000";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#fff";
  context.strokeStyle = "#fff";
  context.textAlign = "center";
  context.textBaseline = "middle";
  for (let index = 0; index < KEY_COUNT; index++) {
    paintCell(context, KEYS[index]!, family);
  }
  texture.needsUpdate = true;
}
