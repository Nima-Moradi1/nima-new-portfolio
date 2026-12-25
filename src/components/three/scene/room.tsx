"use client";

/**
 * The room: a plank floor, two plastered walls that meet in a corner, white
 * skirting and a window in the side wall. The window is the daylight source
 * in the light theme and a cool dusk rim in the dark theme; the sky behind
 * it is an unlit gradient that tweens with the palette.
 *
 * Four draw calls: floor, walls, trim, sky.
 */

import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import { MeshBasicMaterial } from "three";
import { FLOOR_SURFACE } from "./contact-shadows";
import { NO_SHADOW_LAYER } from "./layers";
import { buildFloor, buildSky, buildTrim, buildWalls } from "./room-geometry";
import { useStudio } from "./studio-context";
import { PLANK_TILE_METRES } from "./textures";
import { useDisposable } from "./use-disposable";

export function Room() {
  const { materials, runtime } = useStudio();
  const walls = useDisposable(buildWalls);
  const trim = useDisposable(buildTrim);
  const floor = useDisposable(() => buildFloor(PLANK_TILE_METRES));
  const sky = useDisposable(buildSky);
  const skyMaterial = useDisposable(
    () => new MeshBasicMaterial({ vertexColors: true }),
  );
  const applied = useRef(0);

  useFrame(() => {
    if (applied.current === runtime.paletteVersion) return;
    applied.current = runtime.paletteVersion;
    const { colors, scalars } = runtime.palette;
    const color = sky.getAttribute("color");
    // PlaneGeometry lists its two top vertices first, then the bottom two.
    for (let i = 0; i < 4; i++) {
      const tone = i < 2 ? colors.skyTop : colors.skyHorizon;
      color.setXYZ(i, tone.r, tone.g, tone.b);
    }
    color.needsUpdate = true;
    // Values above 1 are intentional: daylight should clip to white.
    skyMaterial.color.setScalar(scalars.skyIntensity);
  });

  return (
    <group name="room">
      <mesh
        geometry={floor}
        material={materials.floor}
        userData={FLOOR_SURFACE}
        receiveShadow
      />
      {/* The walls receive shadows but cast none: see WINDOW.lightDirection. */}
      <mesh geometry={walls} material={materials.wall} receiveShadow />
      <mesh geometry={trim} material={materials.trim} receiveShadow />
      <mesh geometry={sky} material={skyMaterial} layers={NO_SHADOW_LAYER} />
    </group>
  );
}
