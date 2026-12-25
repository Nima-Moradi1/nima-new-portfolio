"use client";

/**
 * The mug by his right hand. Clicking it stops or restarts the steam: a
 * small delight with no function, so it has no DOM counterpart. The steam
 * follows the scene's ambient clock and therefore stands still whenever the
 * scene is paused, on the low tier and under reduced motion.
 */

import { useFrame } from "@react-three/fiber";
import { useCallback, useState } from "react";
import type { Group, ShaderMaterial } from "three";
import { NO_SHADOW_LAYER } from "../layers";
import { PROPS } from "../layout";
import { useStudio } from "../studio-context";
import { useDisposable } from "../use-disposable";
import { useInteractive } from "../use-interactive";
import { buildMug, buildSteam, createSteamMaterial } from "./mug";

function setSteamTime(material: ShaderMaterial, seconds: number) {
  material.uniforms.uTime!.value = seconds;
}

export function CoffeeMug() {
  const { materials, runtime, settings, reducedMotion } = useStudio();
  const [steaming, setSteaming] = useState(true);
  const toggle = useCallback(() => setSteaming((value) => !value), []);
  const { target, handlers } = useInteractive<Group>({ onActivate: toggle, lift: 0.04 });
  const mug = useDisposable(() => buildMug(settings.detail));
  const steam = useDisposable(buildSteam);
  const steamMaterial = useDisposable(createSteamMaterial);
  const moving = steaming && settings.ambientMotion && !reducedMotion;

  useFrame(() => {
    if (moving) setSteamTime(steamMaterial, runtime.elapsed);
  });

  return (
    <group name="mug" position={PROPS.mug as [number, number, number]}>
      <group ref={target} {...handlers}>
        <mesh geometry={mug} material={materials.ceramic} castShadow receiveShadow />
      </group>
      <mesh
        geometry={steam}
        material={steamMaterial}
        layers={NO_SHADOW_LAYER}
        visible={steaming}
      />
    </group>
  );
}
