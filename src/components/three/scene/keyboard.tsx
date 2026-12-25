"use client";

/**
 * The low-profile keyboard: an aluminium tray with a subtle wedge, every
 * keycap in ONE InstancedMesh whose instance id equals `KEYS[i].index`, and
 * an additive backlight that only shows once the room goes dark. Three draw
 * calls in the dark theme, two in the light one.
 *
 * A cap sinks by exactly the amount `keyDepth` reports, the same function
 * the fingertips use, so the key and the finger that presses it stay glued.
 */

import { useFrame } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useRef } from "react";
import {
  DynamicDrawUsage,
  InstancedBufferAttribute,
  Object3D,
  type InstancedMesh,
  type Mesh,
} from "three";
import { KEYS, KEY_COUNT } from "./key-layout";
import { createLegendTexture, paintLegendAtlas } from "./keyboard-atlas";
import {
  CAP_HEIGHT,
  buildCapGeometry,
  buildCaseGeometry,
  buildGlowGeometry,
  buildKeyAttributes,
} from "./keyboard-geometry";
import {
  applyKeyboardPalette,
  createCapMaterials,
  createCaseMaterial,
  createGlowMaterial,
} from "./keyboard-material";
import { keyDepth } from "./keyboard-press";
import { NO_SHADOW_LAYER } from "./layers";
import { KEYBOARD } from "./layout";
import { useStudio } from "./studio-context";
import type { TypingState } from "./typing-script";
import { useCanvasFont } from "./use-canvas-font";
import { useDisposable } from "./use-disposable";

export type KeyboardProps = Record<string, never>;

const ORIGIN = KEYBOARD.origin as [number, number, number];
const REST_Y = KEYBOARD.keyTopY - CAP_HEIGHT / 2;
const helper = new Object3D();

function buildInstancedCaps() {
  const geometry = buildCapGeometry();
  const { key, tone } = buildKeyAttributes();
  geometry.setAttribute("aKey", new InstancedBufferAttribute(key, 4));
  geometry.setAttribute("aTone", new InstancedBufferAttribute(tone, 1));
  return geometry;
}

function writeKey(mesh: InstancedMesh, index: number, depth: number) {
  const key = KEYS[index]!;
  helper.position.set(key.x, REST_Y - depth, key.z);
  helper.updateMatrix();
  mesh.setMatrixAt(index, helper.matrix);
}

function placeKeys(mesh: InstancedMesh) {
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  for (let i = 0; i < KEY_COUNT; i++) writeKey(mesh, i, 0);
  mesh.instanceMatrix.needsUpdate = true;
}

/** Move only the caps whose depth changed since the last frame. */
function sinkKeys(mesh: InstancedMesh, typing: TypingState, depths: Float32Array) {
  let changed = false;
  for (let i = 0; i < KEY_COUNT; i++) {
    const depth = keyDepth(typing, i);
    if (depth === depths[i]) continue;
    depths[i] = depth;
    writeKey(mesh, i, depth);
    changed = true;
  }
  if (changed) mesh.instanceMatrix.needsUpdate = true;
}

function showGlow(mesh: Mesh | null, backlight: number) {
  // No backlight in daylight: skip the draw call altogether.
  if (mesh) mesh.visible = backlight > 0.004;
}

export function Keyboard() {
  const { materials, runtime, actions } = useStudio();
  const font = useCanvasFont("--font-geist-sans", "sans-serif");
  const keys = useRef<InstancedMesh>(null);
  const glow = useRef<Mesh>(null);
  const cap = useDisposable(buildInstancedCaps);
  const body = useDisposable(buildCaseGeometry);
  const halo = useDisposable(buildGlowGeometry);
  const legend = useDisposable(createLegendTexture);
  const caps = useDisposable(() => createCapMaterials(materials.plasticLight, legend));
  const tray = useDisposable(() => createCaseMaterial(materials.metalDark));
  const backlight = useDisposable(createGlowMaterial);
  // How far each key is sunk right now, so untouched keys cost nothing.
  const sunk = useRef(new Float32Array(KEY_COUNT));
  const applied = useRef(0);

  useEffect(() => {
    paintLegendAtlas(legend, font.family);
    actions.invalidate();
  }, [legend, font.family, font.ready, actions]);

  useLayoutEffect(() => {
    if (keys.current) placeKeys(keys.current);
  }, []);

  useFrame(() => {
    if (applied.current !== runtime.paletteVersion) {
      applied.current = runtime.paletteVersion;
      showGlow(
        glow.current,
        applyKeyboardPalette(runtime.palette, caps, tray, backlight.material),
      );
    }
    if (keys.current) sinkKeys(keys.current, runtime.typing, sunk.current);
  });

  return (
    <group name="keyboard" position={ORIGIN}>
      <mesh geometry={body} material={tray} castShadow receiveShadow />
      <instancedMesh
        ref={keys}
        args={[cap, caps.material, KEY_COUNT]}
        customDepthMaterial={caps.depth}
        // Stretched caps are wider than the bounds three derives from 1u.
        frustumCulled={false}
        castShadow
        receiveShadow
      />
      <mesh
        ref={glow}
        geometry={halo}
        material={backlight.material}
        layers={NO_SHADOW_LAYER}
        renderOrder={2}
        visible={false}
      />
    </group>
  );
}
