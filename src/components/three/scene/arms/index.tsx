"use client";

/**
 * Both arms: short sleeves, upper arms, forearms, palms and five fingers of
 * three bones each, in two draw calls (skin capsules and sleeves).
 *
 * The arms own no clock. Every frame they read the shared typing state and
 * solve where the wrists and fingertips must be (rig.ts): the finger named
 * by the state lands on the key named by the state and follows that key's
 * own travel, so what the screen shows, the cap that sinks and the pad that
 * pushes it are one event.
 */

import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useRef, useState } from "react";
import {
  DynamicDrawUsage,
  InstancedBufferAttribute,
  type BufferGeometry,
  type InstancedMesh,
} from "three";
import { LEFT, RIGHT } from "../key-layout";
import type { StudioRuntime } from "../runtime";
import { useStudio } from "../studio-context";
import { useDisposable } from "../use-disposable";
import {
  buildCapsuleGeometry,
  createCapsuleMaterials,
  writeAligned,
} from "./capsules";
import { HAND_FRAMES, createRig, stepRig, type ArmRig } from "./rig";
import { SKIN_INSTANCES, tintSkin, writeHandSkin } from "./skin";
import { buildSleeveGeometry } from "./sleeve";

export type ArmsProps = Record<string, never>;

const HANDS = [LEFT, RIGHT] as const;

type ArmState = {
  rig: ArmRig;
  /** Per instance: end radius and length, both relative to the start radius. */
  shape: Float32Array;
  /** The meshes the buffers were last written to; they change on remount. */
  skin: InstancedMesh | null;
  sleeves: InstancedMesh | null;
};

function createArmState(): ArmState {
  return {
    rig: createRig(),
    shape: new Float32Array(SKIN_INSTANCES * 2),
    skin: null,
    sleeves: null,
  };
}

function buildSkinGeometry(detail: number, shape: Float32Array): BufferGeometry {
  const geometry = buildCapsuleGeometry(
    Math.max(8, Math.round(14 * detail)),
    Math.max(3, Math.round(5 * detail)),
  );
  const attribute = new InstancedBufferAttribute(shape, 2);
  attribute.setUsage(DynamicDrawUsage);
  geometry.setAttribute("aShape", attribute);
  return geometry;
}

function prepare(skin: InstancedMesh, sleeves: InstancedMesh) {
  skin.instanceMatrix.setUsage(DynamicDrawUsage);
  sleeves.instanceMatrix.setUsage(DynamicDrawUsage);
  tintSkin(skin);
}

/** Solve the arms for this frame and upload what moved. */
function updateArms(
  state: ArmState,
  runtime: StudioRuntime,
  skin: InstancedMesh,
  sleeves: InstancedMesh,
) {
  if (state.skin !== skin || state.sleeves !== sleeves) {
    state.skin = skin;
    state.sleeves = sleeves;
    state.rig.fresh = true;
  }
  if (!stepRig(state.rig, runtime.typing, runtime.delta)) return;
  for (const hand of HANDS) {
    const pose = state.rig.poses[hand];
    const { shoulder } = HAND_FRAMES[hand];
    writeHandSkin(skin, state.shape, hand, pose);
    writeAligned(
      sleeves,
      hand,
      shoulder[0],
      shoulder[1],
      shoulder[2],
      pose.elbow[0],
      pose.elbow[1],
      pose.elbow[2],
    );
  }
  skin.instanceMatrix.needsUpdate = true;
  skin.geometry.getAttribute("aShape").needsUpdate = true;
  sleeves.instanceMatrix.needsUpdate = true;
}

export function Arms() {
  const { materials, runtime, settings } = useStudio();
  const [state] = useState(createArmState);
  const [detail] = useState(settings.detail);
  const capsule = useDisposable(() => buildSkinGeometry(detail, state.shape));
  const sleeve = useDisposable(() =>
    buildSleeveGeometry(Math.max(12, Math.round(24 * detail))),
  );
  const skinMaterials = useDisposable(() => createCapsuleMaterials(materials.skin));
  const skin = useRef<InstancedMesh>(null);
  const sleeves = useRef<InstancedMesh>(null);
  const applied = useRef(0);

  useLayoutEffect(() => {
    if (skin.current && sleeves.current) prepare(skin.current, sleeves.current);
  }, []);

  useFrame(() => {
    if (!skin.current || !sleeves.current) return;
    if (applied.current !== runtime.paletteVersion) {
      applied.current = runtime.paletteVersion;
      const tone = runtime.palette.colors.skin;
      skinMaterials.material.color.setRGB(tone.r, tone.g, tone.b);
    }
    updateArms(state, runtime, skin.current, sleeves.current);
  });

  return (
    <group name="arms">
      <instancedMesh
        ref={skin}
        args={[capsule, skinMaterials.material, SKIN_INSTANCES]}
        customDepthMaterial={skinMaterials.depth}
        // The bounds three derives ignore the shader's stretch.
        frustumCulled={false}
        castShadow
        receiveShadow
      />
      <instancedMesh
        ref={sleeves}
        args={[sleeve, materials.shirt, 2]}
        frustumCulled={false}
        castShadow
        receiveShadow
      />
    </group>
  );
}
