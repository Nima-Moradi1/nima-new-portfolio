"use client";

/**
 * PLACEHOLDER: the articulated desk lamp. Replace the geometry and polish
 * the light (soft visible cone, bulb warm-up, pull cord if you like); keep
 * the export name, the props type and LAMP from layout.ts.
 *
 * What this placeholder already proves, and the final lamp must keep:
 * - Clicking or tapping ANY part of the lamp calls `onToggle` through
 *   `useInteractive` (drag guard, controls lock, hover, invalidate). The
 *   invisible proxy makes the thin arms easy to hit.
 * - The light is real: a SpotLight aimed at LAMP.aim whose intensity follows
 *   `runtime.palette.scalars.lampLevel` (0 = off in the light theme, 1 = on
 *   in the dark theme), so it tweens with the theme and then stops.
 */

import { useFrame } from "@react-three/fiber";
import { useRef, useState } from "react";
import {
  ConeGeometry,
  MeshBasicMaterial,
  Object3D,
  Quaternion,
  Vector3,
  type Group,
  type SpotLight,
} from "three";
import { cylinderPart, mergeParts, tubePart } from "./geometry";
import { LAMP } from "./layout";
import type { PaletteMix } from "./palette";
import { useStudio } from "./studio-context";
import { useDisposable } from "./use-disposable";
import { useInteractive } from "./use-interactive";

export type LampProps = {
  /** True in the dark theme. Prefer `lampLevel` for anything that animates. */
  lit: boolean;
  /** Toggle the site theme. */
  onToggle: () => void;
};

/** Candela of the bulb at full level; tuned with the dark palette. */
const LAMP_CANDELA = 14;

const aimDirection = new Vector3(
  LAMP.aim[0] - LAMP.headPivot[0],
  LAMP.aim[1] - LAMP.headPivot[1],
  LAMP.aim[2] - LAMP.headPivot[2],
).normalize();

function buildBody() {
  const shade = new ConeGeometry(LAMP.shadeRadius, LAMP.shadeLength, 20, 1, true);
  // A cone points up with its apex at +Y; turn the apex away from the aim.
  shade.translate(0, -LAMP.shadeLength / 2, 0);
  shade.applyQuaternion(
    new Quaternion().setFromUnitVectors(new Vector3(0, -1, 0), aimDirection),
  );
  shade.translate(LAMP.headPivot[0], LAMP.headPivot[1], LAMP.headPivot[2]);
  return mergeParts([
    cylinderPart(0.085, 0.095, 0.022, [LAMP.base[0], LAMP.base[1] + 0.011, LAMP.base[2]], 24),
    tubePart([LAMP.base[0], LAMP.base[1] + 0.02, LAMP.base[2]], LAMP.elbow, 0.011, 10),
    tubePart(LAMP.elbow, LAMP.headPivot, 0.011, 10),
    shade,
  ]);
}

const BULB_OFFSET = LAMP.shadeLength * 0.6;
const BULB: [number, number, number] = [
  LAMP.headPivot[0] + aimDirection.x * BULB_OFFSET,
  LAMP.headPivot[1] + aimDirection.y * BULB_OFFSET,
  LAMP.headPivot[2] + aimDirection.z * BULB_OFFSET,
];

function createAimTarget() {
  const target = new Object3D();
  target.position.set(LAMP.aim[0], LAMP.aim[1], LAMP.aim[2]);
  return target;
}

/** The light and the bulb follow the palette's lamp level (0 off, 1 on). */
function applyLampLevel(
  light: SpotLight | null,
  bulb: MeshBasicMaterial,
  palette: PaletteMix,
) {
  const warm = palette.colors.lampWarm;
  const level = palette.scalars.lampLevel;
  if (light) {
    light.color.setRGB(warm.r, warm.g, warm.b);
    light.intensity = level * LAMP_CANDELA;
  }
  // A dim grey bulb when off, a hot filament when on.
  const glow = 0.12 + level * 3;
  bulb.color.setRGB(warm.r * glow, warm.g * glow, warm.b * glow);
}

export function Lamp({ onToggle }: LampProps) {
  const { materials, runtime, settings } = useStudio();
  const { target, handlers } = useInteractive<Group>({
    onActivate: onToggle,
    lift: 0.02,
  });
  const body = useDisposable(buildBody);
  const bulbMaterial = useDisposable(
    () => new MeshBasicMaterial({ toneMapped: false }),
  );
  const light = useRef<SpotLight>(null);
  const applied = useRef(0);
  const [aim] = useState(createAimTarget);

  useFrame(() => {
    if (applied.current === runtime.paletteVersion) return;
    applied.current = runtime.paletteVersion;
    applyLampLevel(light.current, bulbMaterial, runtime.palette);
  });

  return (
    <group name="lamp-placeholder">
      {/* Scale the hover lift from the lamp foot, not from the world origin. */}
      <group position={LAMP.base as [number, number, number]}>
        <group ref={target} {...handlers}>
          <group position={[-LAMP.base[0], -LAMP.base[1], -LAMP.base[2]]}>
            <mesh geometry={body} material={materials.placeholder} castShadow />
            <mesh position={BULB} material={bulbMaterial}>
              <sphereGeometry args={[0.024, 14, 10]} />
            </mesh>
            {/* Invisible, generous hit volume around the head and the arms. */}
            <mesh
              visible={false}
              position={[
                (LAMP.elbow[0] + LAMP.headPivot[0]) / 2,
                (LAMP.base[1] + LAMP.headPivot[1]) / 2 + 0.06,
                (LAMP.elbow[2] + LAMP.headPivot[2]) / 2,
              ]}
            >
              <boxGeometry args={[0.36, LAMP.headPivot[1] - LAMP.base[1] + 0.1, 0.5]} />
            </mesh>
          </group>
        </group>
      </group>
      <primitive object={aim} />
      <spotLight
        ref={light}
        position={BULB}
        target={aim}
        angle={0.82}
        penumbra={0.8}
        decay={2}
        distance={5}
        intensity={0}
        castShadow={settings.shadows}
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />
    </group>
  );
}
