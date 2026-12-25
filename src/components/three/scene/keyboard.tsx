"use client";

/**
 * PLACEHOLDER: the low-profile keyboard. Replace the look (case, legend
 * atlas, backlight); keep the export name, the props type, KEYBOARD from
 * layout.ts and KEYS from key-layout.ts.
 *
 * What this placeholder already proves: all keycaps are ONE InstancedMesh
 * whose instance id equals `KEYS[i].index`, and the caps that move are
 * exactly the keys in `runtime.typing.presses`, sunk by the same envelope
 * that drives the fingers. Only the matrices of keys that changed are
 * rewritten, and nothing is allocated per frame.
 */

import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useRef } from "react";
import { BoxGeometry, Object3D, type InstancedMesh } from "three";
import { boxPart } from "./geometry";
import { KEYS, KEY_COUNT } from "./key-layout";
import { KEYBOARD } from "./layout";
import { useStudio } from "./studio-context";
import { useDisposable } from "./use-disposable";

export type KeyboardProps = Record<string, never>;

const CAP_HEIGHT = KEYBOARD.keyTopY - KEYBOARD.caseHeight;
const helper = new Object3D();

function writeKey(mesh: InstancedMesh, index: number, sink: number) {
  const key = KEYS[index]!;
  helper.position.set(key.x, KEYBOARD.keyTopY - CAP_HEIGHT / 2 - sink, key.z);
  helper.scale.set(key.width, CAP_HEIGHT, key.depth);
  helper.updateMatrix();
  mesh.setMatrixAt(index, helper.matrix);
}

export function Keyboard() {
  const { materials, runtime } = useStudio();
  const keys = useRef<InstancedMesh>(null);
  const cap = useDisposable(() => new BoxGeometry(1, 1, 1));
  const body = useDisposable(() =>
    boxPart(
      [KEYBOARD.caseSize[0], KEYBOARD.caseHeight, KEYBOARD.caseSize[1]],
      [0, KEYBOARD.caseHeight / 2, 0],
    ),
  );
  // How far each key is currently sunk, so untouched keys cost nothing.
  const sunk = useRef(new Float32Array(KEY_COUNT));

  useLayoutEffect(() => {
    const mesh = keys.current;
    if (!mesh) return;
    for (let i = 0; i < KEY_COUNT; i++) writeKey(mesh, i, 0);
    mesh.instanceMatrix.needsUpdate = true;
  }, []);

  useFrame(() => {
    const mesh = keys.current;
    if (!mesh) return;
    const { presses } = runtime.typing;
    const depths = sunk.current;
    let changed = false;
    for (let i = 0; i < KEY_COUNT; i++) {
      let envelope = 0;
      for (const press of presses) {
        if (press.keyIndex === i && press.envelope > envelope) {
          envelope = press.envelope;
        }
      }
      const depth = envelope * KEYBOARD.keyTravel;
      if (depth === depths[i]) continue;
      depths[i] = depth;
      writeKey(mesh, i, depth);
      changed = true;
    }
    if (changed) mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <group name="keyboard-placeholder" position={KEYBOARD.origin as [number, number, number]}>
      <mesh geometry={body} material={materials.placeholder} castShadow receiveShadow />
      <instancedMesh
        ref={keys}
        args={[cap, materials.plasticLight, KEY_COUNT]}
        castShadow
        receiveShadow
      />
    </group>
  );
}
