"use client";

/**
 * The desk lamp, which is also the site's theme switch.
 *
 * - Clicking or tapping any part of it (foot, arms, head; generous invisible
 *   volumes surround the thin parts) calls `onToggle` through
 *   `useInteractive`, which brings the drag guard, the pointer cursor and
 *   the hover easing. The DOM lamp button calls the same handler, so the two
 *   cannot drift apart.
 * - The light is real: a warm SpotLight in the bulb aimed at LAMP.aim, with
 *   a soft edge and, on the high tier, a shadow map, plus a weak fill that
 *   stands in for the light the desk bounces onto the wall.
 * - Everything follows `palette.scalars.lampLevel`, which the theme tween
 *   moves between 0 and 1: the filament warms up, then the pool and the beam
 *   follow. When the tween ends nothing here asks for another frame.
 *
 * Three meshes: body (enamel and hardware), glow, beam (only while lit).
 * The geometry, the curves and the materials live in ./props/lamp-*.ts.
 */

import { useFrame } from "@react-three/fiber";
import { useRef, useState } from "react";
import {
  Object3D,
  type Group,
  type Mesh,
  type PointLight,
  type SpotLight,
} from "three";
import { NO_SHADOW_LAYER } from "./layers";
import { LAMP } from "./layout";
import {
  buildLampBeam,
  buildLampBody,
  buildLampGlow,
  buildLampHitVolume,
} from "./props/lamp-geometry";
import { BULB, SPOT_ANGLE } from "./props/lamp-light";
import {
  applyLamp,
  createBeamMaterial,
  createBodyMaterial,
  createGlowMaterial,
} from "./props/lamp-materials";
import { useStudio } from "./studio-context";
import { useDisposable } from "./use-disposable";
import { useInteractive } from "./use-interactive";

export type LampProps = {
  /** True in the dark theme. Prefer `lampLevel` for anything that animates. */
  lit: boolean;
  /** Toggle the site theme. */
  onToggle: () => void;
};

const BASE = LAMP.base as [number, number, number];
const FROM_BASE: [number, number, number] = [-BASE[0], -BASE[1], -BASE[2]];
const BULB_POSITION = BULB as [number, number, number];

function createAimTarget() {
  const target = new Object3D();
  target.position.set(LAMP.aim[0], LAMP.aim[1], LAMP.aim[2]);
  return target;
}

export function Lamp({ lit, onToggle }: LampProps) {
  const { materials, runtime, settings } = useStudio();
  const { target, handlers, hover } = useInteractive<Group>({
    onActivate: onToggle,
    lift: 0.02,
  });
  const body = useDisposable(buildLampBody);
  const glow = useDisposable(buildLampGlow);
  const beam = useDisposable(buildLampBeam);
  const hitVolume = useDisposable(buildLampHitVolume);
  const bodyMaterial = useDisposable(() => createBodyMaterial(materials.signal));
  const glowMaterial = useDisposable(createGlowMaterial);
  const beamMaterial = useDisposable(createBeamMaterial);
  const spot = useRef<SpotLight>(null);
  const fill = useRef<PointLight>(null);
  const beamMesh = useRef<Mesh>(null);
  const applied = useRef({ version: 0, hover: -1 });
  const [aim] = useState(createAimTarget);

  useFrame(() => {
    const last = applied.current;
    if (last.version === runtime.paletteVersion && last.hover === hover.current) {
      return;
    }
    last.version = runtime.paletteVersion;
    last.hover = hover.current;
    applyLamp(
      {
        spot: spot.current,
        fill: fill.current,
        beam: beamMesh.current,
        body: bodyMaterial,
        glow: glowMaterial,
        beamMaterial,
      },
      runtime.palette,
      hover.current,
    );
  });

  return (
    <group name="lamp" userData={{ lit }}>
      {/* Scale the hover lift from the lamp foot, not from the world origin. */}
      <group position={BASE}>
        <group ref={target} {...handlers}>
          <group position={FROM_BASE}>
            <mesh geometry={body} material={bodyMaterial} castShadow receiveShadow />
            {/* The light source sits inside this mesh: it must not cast. */}
            <mesh geometry={glow} material={glowMaterial} />
            <mesh
              ref={beamMesh}
              geometry={beam}
              material={beamMaterial}
              layers={NO_SHADOW_LAYER}
              visible={false}
            />
            <mesh geometry={hitVolume} visible={false} />
          </group>
        </group>
      </group>
      <primitive object={aim} />
      <spotLight
        ref={spot}
        position={BULB_POSITION}
        target={aim}
        angle={SPOT_ANGLE}
        penumbra={0.9}
        decay={2}
        distance={4}
        intensity={0}
        castShadow={settings.shadows}
        shadow-mapSize={[1024, 1024]}
        shadow-camera-near={0.09}
        shadow-bias={-0.0006}
        shadow-normalBias={0.02}
        shadow-radius={4}
      />
      <pointLight ref={fill} position={BULB_POSITION} decay={2} distance={2.6} intensity={0} />
    </group>
  );
}
