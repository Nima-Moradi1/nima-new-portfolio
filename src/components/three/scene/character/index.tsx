"use client";

/**
 * The seated character: head, hair and beard, eyes that blink and look
 * around, T-shirt, trousers and shoes. The arms are a separate module that
 * attaches at the shoulder anchors of layout.ts.
 *
 * This is a stylised likeness of the owner, sculpted by hand from his
 * portrait (hair line, brows, beard, proportions of the face), not a scan
 * of him. The framed photo on the wall is the real thing.
 *
 * Seven draw calls: head skin, hair, lids, irises (one instanced mesh),
 * shirt, trousers, shoes. Nothing here uses React state for motion: the
 * pose is recomputed from the runtime store on every rendered frame, so it
 * holds still whenever the scene is paused and under reduced motion.
 */

import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import {
  Euler,
  Matrix4,
  Quaternion,
  Vector3,
  type Group,
  type InstancedMesh,
  type Mesh,
} from "three";
import { CHARACTER } from "../layout";
import type { StudioRuntime } from "../runtime";
import { useStudio } from "../studio-context";
import { useDisposable } from "../use-disposable";
import { buildCharacter } from "./build";
import { EYE } from "./head-features";
import { createCharacterMaterials } from "./materials";
import {
  createMotionState,
  stepMotion,
  viewerAngles,
  type HeadPose,
  type MotionFrame,
  type ViewerAngles,
} from "./motion";

// The character takes everything from the studio context today. The type is
// exported so the integration point stays stable if that ever changes.
export type CharacterProps = Record<string, never>;

const PELVIS: [number, number, number] = [...CHARACTER.pelvis];
const NECK_BASE: [number, number, number] = [...CHARACTER.neckBase];
/** The head meshes are modelled around the head centre; the pivot is lower. */
const HEAD_OFFSET: [number, number, number] = [
  CHARACTER.headCenter[0] - CHARACTER.neckBase[0],
  CHARACTER.headCenter[1] - CHARACTER.neckBase[1],
  CHARACTER.headCenter[2] - CHARACTER.neckBase[2],
];
/** One breath: the chest rises and swells, and the head rides on it. */
const BREATH = { rise: 0.0035, swell: 0.012, head: 0.002 } as const;
const EYES = [-EYE.x, EYE.x] as const;

type Rig = {
  neck: Group;
  head: Group;
  torso: Mesh;
  lids: Mesh;
  irises: InstancedMesh;
};

// Scratch objects: nothing is allocated per frame.
const matrix = new Matrix4();
const gaze = new Quaternion();
const euler = new Euler(0, 0, 0, "YXZ");
const eyeCentre = new Vector3();
const unitScale = new Vector3(1, 1, 1);
const viewer: ViewerAngles = { yaw: 0, pitch: 0 };

function createFrame(): MotionFrame {
  return {
    elapsed: 0,
    delta: 0,
    fixingTypo: false,
    resting: true,
    viewerYaw: 0,
    viewerPitch: 0,
    pointerX: 0,
    pointerY: 0,
    pointerInside: false,
    still: false,
  };
}

function readFrame(
  frame: MotionFrame,
  runtime: StudioRuntime,
  camera: Vector3,
  still: boolean,
): MotionFrame {
  viewerAngles(camera.x, camera.y, camera.z, viewer);
  frame.elapsed = runtime.elapsed;
  frame.delta = runtime.delta;
  frame.fixingTypo = runtime.typing.typo !== "";
  frame.resting = runtime.typing.resting;
  frame.viewerYaw = viewer.yaw;
  frame.viewerPitch = viewer.pitch;
  frame.pointerX = runtime.pointer.x;
  frame.pointerY = runtime.pointer.y;
  frame.pointerInside = runtime.pointer.inside;
  frame.still = still;
  return frame;
}

function applyPose(rig: Rig, pose: HeadPose): void {
  // Yaw on the outer group, pitch and roll on the inner one (layout.ts).
  rig.neck.rotation.y = CHARACTER.restHeadYaw + pose.yaw;
  rig.neck.position.y = CHARACTER.neckBase[1] + BREATH.head * pose.breath;
  rig.head.rotation.x = CHARACTER.restHeadPitch + pose.pitch;
  rig.head.rotation.z = pose.roll;
  rig.torso.scale.set(
    1,
    1 + BREATH.rise * pose.breath,
    1 + BREATH.swell * pose.breath,
  );
  if (rig.lids.morphTargetInfluences) {
    rig.lids.morphTargetInfluences[0] = pose.blink;
  }
  // Each iris turns about the centre of its own eye.
  gaze.setFromEuler(euler.set(pose.eyePitch, pose.eyeYaw, 0));
  for (let eye = 0; eye < EYES.length; eye++) {
    eyeCentre.set(EYES[eye]!, EYE.y, -EYE.f);
    rig.irises.setMatrixAt(eye, matrix.compose(eyeCentre, gaze, unitScale));
  }
  rig.irises.instanceMatrix.needsUpdate = true;
}

export function Character() {
  const { materials, settings, reducedMotion, runtime } = useStudio();
  const detail = settings.detail;
  const parts = useDisposable(() => buildCharacter(detail));
  const tinted = useDisposable(() => createCharacterMaterials(materials));
  const still = reducedMotion || !settings.ambientMotion;

  const neck = useRef<Group>(null);
  const head = useRef<Group>(null);
  const torso = useRef<Mesh>(null);
  const lids = useRef<Mesh>(null);
  const irises = useRef<InstancedMesh>(null);
  const motion = useRef(createMotionState());
  const frame = useRef(createFrame());
  const paletteVersion = useRef(0);

  useFrame((state) => {
    if (paletteVersion.current !== runtime.paletteVersion) {
      paletteVersion.current = runtime.paletteVersion;
      tinted.sync();
    }
    if (
      !neck.current ||
      !head.current ||
      !torso.current ||
      !lids.current ||
      !irises.current
    ) {
      return;
    }
    const pose = stepMotion(
      motion.current,
      readFrame(frame.current, runtime, state.camera.position, still),
    );
    applyPose(
      {
        neck: neck.current,
        head: head.current,
        torso: torso.current,
        lids: lids.current,
        irises: irises.current,
      },
      pose,
    );
  });

  return (
    <group name="character">
      <mesh
        ref={torso}
        name="character-shirt"
        geometry={parts.shirt}
        material={tinted.shirt}
        position={PELVIS}
        castShadow
        receiveShadow
      />
      <mesh
        name="character-trousers"
        geometry={parts.trousers}
        material={materials.trousers}
        castShadow
        receiveShadow
      />
      <mesh
        name="character-shoes"
        geometry={parts.shoes}
        material={tinted.shoe}
        receiveShadow
      />
      <group ref={neck} position={NECK_BASE}>
        <group ref={head}>
          <group position={HEAD_OFFSET}>
            <mesh
              name="character-head"
              geometry={parts.skin}
              material={tinted.skin}
              castShadow
              receiveShadow
            />
            <mesh
              name="character-hair"
              geometry={parts.hair}
              material={tinted.hair}
              receiveShadow
            />
            {/* Geometry through args: three sets up morph targets in the
                constructor, and the blink is morph target 0. */}
            <mesh
              ref={lids}
              name="character-lids"
              args={[parts.lids, tinted.skin]}
            />
            <instancedMesh
              ref={irises}
              name="character-eyes"
              args={[parts.iris, tinted.eye, 2]}
              frustumCulled={false}
            />
          </group>
        </group>
      </group>
    </group>
  );
}
