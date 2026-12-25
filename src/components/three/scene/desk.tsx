"use client";

/**
 * The desk: wood top, steel frame with its cable tray, and a felt mat under
 * the keyboard. Three draw calls; everything is static merged geometry.
 */

import { DESK_SURFACE } from "./contact-shadows";
import { buildDeskFrame, buildDeskMat, buildDeskTop } from "./desk-geometry";
import { useStudio } from "./studio-context";
import { useDisposable } from "./use-disposable";

export function Desk() {
  const { materials } = useStudio();
  const top = useDisposable(buildDeskTop);
  const frame = useDisposable(buildDeskFrame);
  const mat = useDisposable(buildDeskMat);
  return (
    <group name="desk">
      <mesh
        geometry={top}
        material={materials.deskTop}
        userData={DESK_SURFACE}
        castShadow
        receiveShadow
      />
      <mesh geometry={frame} material={materials.deskFrame} castShadow receiveShadow />
      <mesh
        geometry={mat}
        material={materials.deskMat}
        userData={DESK_SURFACE}
        receiveShadow
      />
    </group>
  );
}
