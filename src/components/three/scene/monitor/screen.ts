/**
 * The picture on the monitor: one canvas, one texture, one unlit material.
 *
 * The material is unlit and skips tone mapping on purpose: a display emits
 * its own light, so the editor keeps its exact token colours whatever the
 * room's exposure is, and reads as the brightest thing on the desk at night.
 */

import {
  CanvasTexture,
  LinearFilter,
  MeshBasicMaterial,
  SRGBColorSpace,
} from "three";
import type { TypingState } from "../typing-script";
import { CANVAS_HEIGHT, CANVAS_WIDTH } from "./editor-layout";
import { createEditorPainter, type EditorPainter } from "./editor-painter";

export type Screen = {
  texture: CanvasTexture;
  material: MeshBasicMaterial;
  painter: EditorPainter;
  dispose: () => void;
};

export function createScreen(anisotropy: number): Screen {
  const canvas = document.createElement("canvas");
  canvas.width = CANVAS_WIDTH;
  canvas.height = CANVAS_HEIGHT;
  const texture = new CanvasTexture(canvas);
  texture.name = "studio-editor";
  texture.colorSpace = SRGBColorSpace;
  // The texture changes with every keystroke; a mip chain would be rebuilt
  // each time. The screen is seen at an angle instead, which is exactly
  // what anisotropic filtering of the base level is good at.
  texture.generateMipmaps = false;
  texture.minFilter = LinearFilter;
  texture.magFilter = LinearFilter;
  texture.anisotropy = anisotropy;
  const material = new MeshBasicMaterial({ map: texture, toneMapped: false });
  material.name = "studio-screen";
  return {
    texture,
    material,
    painter: createEditorPainter(canvas),
    dispose() {
      texture.dispose();
      material.dispose();
    },
  };
}

/** Repaint what changed, and upload only if something did. */
export function refreshScreen(
  screen: Screen,
  typing: TypingState,
  dark: boolean,
  family: string,
): boolean {
  if (!screen.painter.paint(typing, dark, family)) return false;
  screen.texture.needsUpdate = true;
  return true;
}

/** Brightness of the panel: full at rest would glare in the daylight room. */
export function setScreenLevel(screen: Screen, level: number): void {
  screen.material.color.setScalar(level);
}
