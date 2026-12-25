"use client";

/**
 * The monitor: a slim display on an aluminium stand, showing the editor he
 * types into. Three draw calls (panel, stand, screen) and one light.
 *
 * The screen owns no clock. It repaints from the shared typing state, the
 * same object the keyboard and the arms read in this frame, and only when
 * that state says the text changed (editor-layout.ts decides how much).
 */

import { useFrame, useThree } from "@react-three/fiber";
import { useRef } from "react";
import type { Group, PointLight } from "three";
import { MONITOR } from "../layout";
import { useStudio } from "../studio-context";
import { useCanvasFont } from "../use-canvas-font";
import { useDisposable } from "../use-disposable";
import { useInteractive } from "../use-interactive";
import { buildPanelGeometry, buildStandGeometry } from "./monitor-geometry";
import { createScreen, refreshScreen, setScreenLevel } from "./screen";

export type MonitorProps = {
  /** Skip to the next snippet. */
  onCycle: () => void;
};

const SCREEN_CENTER = MONITOR.screenCenter as [number, number, number];
const STAND_BASE = MONITOR.standBase as [number, number, number];
const [SCREEN_WIDTH, SCREEN_HEIGHT] = MONITOR.screenSize;
/** A touch under full white, lifted on hover to say "this is clickable". */
const SCREEN_LEVEL = 0.93;
const HOVER_GAIN = 0.07;
/**
 * Share of the palette's glow level that reaches his face and hands. High
 * enough that the screen, not the lamp behind him, models his face at night.
 */
const GLOW_GAIN = 0.85;

export function Monitor({ onCycle }: MonitorProps) {
  const { materials, runtime, lampOn } = useStudio();
  const maxAnisotropy = useThree((state) => state.gl.capabilities.getMaxAnisotropy());
  // No lift: a display that swells under the pointer would look broken.
  const { target, handlers, hover } = useInteractive<Group>({
    onActivate: onCycle,
    lift: 0,
  });
  const font = useCanvasFont("--font-geist-mono", "monospace");
  const screen = useDisposable(() => createScreen(Math.min(8, maxAnisotropy)));
  const panel = useDisposable(buildPanelGeometry);
  const stand = useDisposable(buildStandGeometry);
  const glow = useRef<PointLight>(null);
  const applied = useRef({ palette: 0, level: -1 });

  useFrame(() => {
    // Canvas text does not wait for web fonts: painting earlier would show
    // (and measure) a fallback face for the first frames.
    if (font.ready) refreshScreen(screen, runtime.typing, lampOn, font.family);

    const state = applied.current;
    const level = SCREEN_LEVEL + hover.current * HOVER_GAIN;
    if (state.level !== level) {
      state.level = level;
      setScreenLevel(screen, level);
    }
    if (glow.current && state.palette !== runtime.paletteVersion) {
      state.palette = runtime.paletteVersion;
      const { colors, scalars } = runtime.palette;
      glow.current.color.setRGB(colors.screenGlow.r, colors.screenGlow.g, colors.screenGlow.b);
      glow.current.intensity = scalars.screenGlowIntensity * GLOW_GAIN;
    }
  });

  return (
    <group name="monitor">
      <mesh
        geometry={stand}
        material={materials.metal}
        position={STAND_BASE}
        rotation-y={MONITOR.yaw}
        castShadow
        receiveShadow
      />
      <group position={SCREEN_CENTER} rotation-y={MONITOR.yaw}>
        <group ref={target} rotation-x={MONITOR.tilt} {...handlers}>
          <mesh geometry={panel} material={materials.plasticDark} castShadow />
          <mesh material={screen.material}>
            <planeGeometry args={[SCREEN_WIDTH, SCREEN_HEIGHT]} />
          </mesh>
          <pointLight ref={glow} position={[0, 0, 0.32]} distance={2.2} decay={2} intensity={0} />
        </group>
      </group>
    </group>
  );
}
