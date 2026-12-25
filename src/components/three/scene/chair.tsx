"use client";

/**
 * The ergonomic task chair: upholstered seat, lumbar-curved back and
 * headrest on hard shells, armrests, a tilt mechanism, a gas lift and a
 * five-star base on casters. The geometry lives in chair-geometry.ts, merged
 * into one mesh per material, so the whole chair costs four draw calls.
 *
 * The chair's own frame has its origin on the floor under the centre of the
 * seat; the top of the cushion is SEAT.position and the chair faces -Z.
 */

import { buildChair } from "./chair-geometry";
import { SEAT } from "./layout";
import { useStudio } from "./studio-context";
import { useDisposable } from "./use-disposable";

export type ChairProps = Record<string, never>;

const POSITION: [number, number, number] = [SEAT.position[0], 0, SEAT.position[2]];
const ROTATION: [number, number, number] = [0, SEAT.yaw, 0];

export function Chair() {
  const { materials, settings } = useStudio();
  const detail = settings.detail;
  const chair = useDisposable(() => buildChair(detail));
  return (
    <group name="chair" position={POSITION} rotation={ROTATION}>
      <mesh
        name="chair-upholstery"
        geometry={chair.fabric}
        material={materials.fabric}
        castShadow
        receiveShadow
      />
      <mesh
        name="chair-frame"
        geometry={chair.plastic}
        material={materials.plasticDark}
        castShadow
        receiveShadow
      />
      <mesh name="chair-lift" geometry={chair.metal} material={materials.metal} />
      <mesh
        name="chair-rubber"
        geometry={chair.rubber}
        material={materials.rubber}
        receiveShadow
      />
    </group>
  );
}
