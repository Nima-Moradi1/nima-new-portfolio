"use client";

/**
 * PLACEHOLDER: the monitor (screen, bezel with a finished back, stand, live
 * code texture, screen glow). Replace the look and the painter; keep the
 * export name, the props type and MONITOR from layout.ts.
 *
 * What this placeholder already proves: the screen is a CanvasTexture that
 * is repainted only when `runtime.typing.revision` changes (or the theme or
 * the web font does), and its text is `code.slice(0, charCount) + typo`, the
 * same state the keyboard and the arms read. The real module adds syntax colours, editor chrome, dirty-rect
 * repaints and the transition between snippets (see MODULE_CONTRACT.md).
 */

import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import {
  CanvasTexture,
  LinearFilter,
  MeshBasicMaterial,
  SRGBColorSpace,
  type Group,
  type PointLight,
} from "three";
import { boxPart, cylinderPart, mergeParts, tubePart } from "../geometry";
import { MONITOR } from "../layout";
import { PALETTES } from "../palette";
import { SNIPPETS, VISIBLE_LINES } from "../snippets";
import { useStudio } from "../studio-context";
import type { TypingState } from "../typing-script";
import { useCanvasFont } from "../use-canvas-font";
import { useDisposable } from "../use-disposable";
import { useInteractive } from "../use-interactive";

export type MonitorProps = {
  /** Skip to the next snippet (wire it through `useInteractive`). */
  onCycle: () => void;
};

const CANVAS_WIDTH = 1024;
const CANVAS_HEIGHT = 640;
const FONT_SIZE = 34;
const LINE_HEIGHT = CANVAS_HEIGHT / (VISIBLE_LINES + 1.2);

function createScreen() {
  const canvas = document.createElement("canvas");
  canvas.width = CANVAS_WIDTH;
  canvas.height = CANVAS_HEIGHT;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = LinearFilter;
  const material = new MeshBasicMaterial({ map: texture, toneMapped: false });
  return {
    canvas,
    texture,
    material,
    dispose() {
      texture.dispose();
      material.dispose();
    },
  };
}

type Screen = ReturnType<typeof createScreen>;

function paint(screen: Screen, typing: TypingState, dark: boolean, family: string) {
  const context = screen.canvas.getContext("2d");
  if (!context) return;
  const colors = PALETTES[dark ? "dark" : "light"].colors;
  const snippet = SNIPPETS[typing.snippetIndex]!;
  const lines = (snippet.code.slice(0, typing.charCount) + typing.typo).split("\n");
  context.fillStyle = colors.editorBackground;
  context.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  context.font = `${FONT_SIZE}px ${family}`;
  context.textBaseline = "middle";
  context.fillStyle = colors.editorMuted;
  context.fillText(`PLACEHOLDER  ${snippet.file}`, 28, LINE_HEIGHT * 0.6);
  context.fillStyle = colors.editorText;
  lines.forEach((line, row) => {
    const y = LINE_HEIGHT * (row - typing.scrollOffset + 1.7);
    if (y < LINE_HEIGHT || y > CANVAS_HEIGHT) return;
    context.fillText(line, 28, y);
  });
  screen.texture.needsUpdate = true;
}

function buildBody() {
  const [width, height] = MONITOR.screenSize;
  const { bezel, depth } = MONITOR;
  return boxPart([width + bezel * 2, height + bezel * 2, depth], [0, 0, -depth / 2 - 0.001]);
}

function buildStand() {
  const [bx, by, bz] = MONITOR.standBase;
  const [sx, sy, sz] = MONITOR.screenCenter;
  return mergeParts([
    cylinderPart(0.11, 0.115, 0.012, [bx, by + 0.006, bz], 24),
    tubePart([bx, by + 0.012, bz], [sx + 0.03, sy - 0.05, sz - 0.04], 0.018, 10),
  ]);
}

export function Monitor({ onCycle }: MonitorProps) {
  const { materials, runtime, lampOn } = useStudio();
  const { target, handlers } = useInteractive<Group>({
    onActivate: onCycle,
    lift: 0,
  });
  const font = useCanvasFont("--font-geist-mono", "monospace");
  const screen = useDisposable(createScreen);
  const body = useDisposable(buildBody);
  const stand = useDisposable(buildStand);
  const glow = useRef<PointLight>(null);
  const painted = useRef({ revision: -1, dark: lampOn, family: "" });

  useFrame(() => {
    const { typing, palette } = runtime;
    const state = painted.current;
    if (
      state.revision !== typing.revision ||
      state.dark !== lampOn ||
      state.family !== font.family
    ) {
      state.revision = typing.revision;
      state.dark = lampOn;
      state.family = font.family;
      paint(screen, typing, lampOn, font.family);
    }
    if (glow.current) {
      const tone = palette.colors.screenGlow;
      glow.current.color.setRGB(tone.r, tone.g, tone.b);
      glow.current.intensity = palette.scalars.screenGlowIntensity * 0.55;
    }
  });

  const [width, height] = MONITOR.screenSize;
  return (
    <group name="monitor-placeholder">
      <mesh geometry={stand} material={materials.placeholder} castShadow />
      <group position={MONITOR.screenCenter as [number, number, number]} rotation-y={MONITOR.yaw}>
        <group ref={target} rotation-x={MONITOR.tilt} {...handlers}>
          <mesh geometry={body} material={materials.placeholder} castShadow />
          <mesh material={screen.material}>
            <planeGeometry args={[width, height]} />
          </mesh>
          <pointLight ref={glow} position={[0, 0, 0.32]} distance={2.2} decay={2} intensity={0} />
        </group>
      </group>
    </group>
  );
}
