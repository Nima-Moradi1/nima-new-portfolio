"use client";

/**
 * The light rig for both themes.
 *
 * - A procedural environment (drei Lightformers, rendered once into a small
 *   cube map) gives metals, glass and glossy plastic something to reflect.
 * - A hemisphere light is the soft ambient fill.
 * - One directional light comes from the window side: warm daylight in the
 *   light theme, a cool dusk rim in the dark theme. On the high tier it
 *   casts the furniture's shadows. The walls do not block it, so the room
 *   is equally bright on every tier.
 *
 * The lamp's spot light and the monitor's glow belong to their modules.
 * Every colour and intensity comes from the blended palette, so a theme
 * switch tweens the whole rig; nothing here re-renders while it does.
 */

import { Environment, Lightformer } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useRef, useState } from "react";
import { Object3D, type DirectionalLight, type HemisphereLight } from "three";
import { DESK, WINDOW } from "./layout";
import { useStudio } from "./studio-context";

const SUN_DISTANCE = 7;
/** Half-size of the square the shadow camera covers. */
const SHADOW_EXTENT = 2.2;
/** The shadow map is centred on the furniture, not on the whole room. */
const SHADOW_FOCUS: readonly [number, number, number] = [-0.1, 0.6, 0.45];

/** The key light sits far outside, up the direction the daylight comes from. */
function sunPosition(): [number, number, number] {
  const [dx, dy, dz] = WINDOW.lightDirection;
  const length = Math.hypot(dx, dy, dz);
  return [
    SHADOW_FOCUS[0] - (dx / length) * SUN_DISTANCE,
    SHADOW_FOCUS[1] - (dy / length) * SUN_DISTANCE,
    SHADOW_FOCUS[2] - (dz / length) * SUN_DISTANCE,
  ];
}

const SUN_POSITION = sunPosition();

function createTarget(position: readonly [number, number, number]) {
  const target = new Object3D();
  target.position.set(position[0], position[1], position[2]);
  return target;
}

export function Lighting() {
  const { runtime, settings } = useStudio();
  const hemisphere = useRef<HemisphereLight>(null);
  const sun = useRef<DirectionalLight>(null);
  const applied = useRef(0);
  const [sunTarget] = useState(() => createTarget(SHADOW_FOCUS));

  useFrame(() => {
    if (applied.current === runtime.paletteVersion) return;
    applied.current = runtime.paletteVersion;
    const { colors, scalars } = runtime.palette;
    if (hemisphere.current) {
      const sky = colors.hemisphereSky;
      const ground = colors.hemisphereGround;
      hemisphere.current.color.setRGB(sky.r, sky.g, sky.b);
      hemisphere.current.groundColor.setRGB(ground.r, ground.g, ground.b);
      hemisphere.current.intensity = scalars.hemisphereIntensity;
    }
    if (sun.current) {
      const light = colors.windowLight;
      sun.current.color.setRGB(light.r, light.g, light.b);
      sun.current.intensity = scalars.windowLightIntensity;
    }
  });

  return (
    <>
      <hemisphereLight ref={hemisphere} intensity={0} />
      <primitive object={sunTarget} />
      <directionalLight
        ref={sun}
        intensity={0}
        position={SUN_POSITION}
        target={sunTarget}
        castShadow={settings.shadows}
        shadow-mapSize={[settings.shadowMapSize || 512, settings.shadowMapSize || 512]}
        shadow-bias={-0.0002}
        shadow-normalBias={0.03}
        shadow-radius={5}
        shadow-camera-left={-SHADOW_EXTENT}
        shadow-camera-right={SHADOW_EXTENT}
        shadow-camera-top={SHADOW_EXTENT}
        shadow-camera-bottom={-SHADOW_EXTENT}
        shadow-camera-near={1}
        shadow-camera-far={SUN_DISTANCE + 6}
      />
      <Environment resolution={settings.environmentResolution} frames={1}>
        <color attach="background" args={["#232624"]} />
        {/* The window: the brightest and largest source, on the side wall. */}
        <Lightformer
          form="rect"
          intensity={3.2}
          color="#fff6e8"
          position={[4.5, 1.9, -0.6]}
          scale={[3.4, 2.6, 1]}
          target={[0, DESK.surfaceY, 0]}
        />
        {/* Soft ceiling bounce. */}
        <Lightformer
          form="rect"
          intensity={0.7}
          color="#f3f1ea"
          position={[0, 4.5, 0.4]}
          scale={[7, 7, 1]}
          target={[0, 0, 0]}
        />
        {/* Cool fill from the open side of the room, where the camera is. */}
        <Lightformer
          form="rect"
          intensity={0.55}
          color="#d5e3f5"
          position={[-5, 1.6, -2.5]}
          scale={[5, 3, 1]}
          target={[0, 1, 0]}
        />
        {/* Warm bounce from the floor. */}
        <Lightformer
          form="rect"
          intensity={0.22}
          color="#c9a98a"
          position={[0, -3, 0]}
          scale={[8, 8, 1]}
          target={[0, 0, 0]}
        />
      </Environment>
    </>
  );
}
