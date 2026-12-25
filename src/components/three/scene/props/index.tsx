"use client";

/**
 * PLACEHOLDER: the small objects of the room: the résumé sheet on its stand,
 * mug, phone, notebook and pen, headphones, plant, the wall shelf with
 * books, the two wall frames and the rug. Replace the geometry (split this
 * folder into one file per object); keep the export name, the props type and
 * the positions from layout.ts (RESUME, PROPS, SHELF, FRAMES).
 *
 * What this placeholder already proves, and the final module must keep:
 * - The résumé sheet is textured at runtime from `resumePreview`
 *   (`identity.resumePreview`), so it always shows the current résumé, and a
 *   click on it calls `onOpenResume` through `useInteractive`.
 */

import type { Group } from "three";
import { FLOOR_SURFACE } from "../contact-shadows";
import { boxPart, cylinderPart, mergeParts, place, slabPart, tubePart } from "../geometry";
import { FRAMES, PROPS, RESUME, ROOM, SHELF } from "../layout";
import { useStudio } from "../studio-context";
import { useDisposable } from "../use-disposable";
import { useImageTexture } from "../use-image-texture";
import { useInteractive } from "../use-interactive";

export type StudioPropsProps = {
  /** URL of the résumé preview image; read at runtime, never baked. */
  resumePreview: string;
  /** URL of the owner's portrait for the wall frame. */
  portrait: string;
  onOpenResume: () => void;
  /** Scroll to the About section (the framed portrait). */
  onOpenAbout: () => void;
};

function buildPlaceholders() {
  const { mug, phone, notebook, pen, headphones, plant } = PROPS;
  const [shelfX, shelfY, shelfZ] = SHELF.center;
  const parts = [
    cylinderPart(0.04, 0.036, 0.095, [mug[0], mug[1] + 0.0475, mug[2]], 16),
    boxPart([0.075, 0.009, 0.155], [phone[0], phone[1] + 0.0045, phone[2]], [0, 0.3, 0]),
    boxPart([0.15, 0.014, 0.21], [notebook[0], notebook[1] + 0.007, notebook[2]], [0, -0.12, 0]),
    tubePart(
      [pen[0] - 0.01, pen[1] + 0.006, pen[2] - 0.07],
      [pen[0] + 0.01, pen[1] + 0.006, pen[2] + 0.07],
      0.005,
      8,
    ),
    // Headphones: two cups on a hook at the end of the desk.
    cylinderPart(0.042, 0.042, 0.035, [headphones[0], headphones[1], headphones[2] - 0.08], 14, [0, 0, Math.PI / 2]),
    cylinderPart(0.042, 0.042, 0.035, [headphones[0], headphones[1], headphones[2] + 0.08], 14, [0, 0, Math.PI / 2]),
    // Floor plant: pot and a cone of foliage.
    cylinderPart(0.15, 0.11, 0.28, [plant[0], plant[1] + 0.14, plant[2]], 16),
    cylinderPart(0.02, 0.26, 0.72, [plant[0], plant[1] + 0.64, plant[2]], 12),
    boxPart([SHELF.depth, SHELF.thickness, SHELF.length], SHELF.center),
    // Document stand behind the résumé sheet.
    boxPart([0.06, 0.012, 0.2], [RESUME.position[0] + 0.07, RESUME.position[1] - 0.09, RESUME.position[2] + 0.01]),
  ];
  for (let book = 0; book < 6; book++) {
    const height = 0.17 + (book % 3) * 0.025;
    parts.push(
      boxPart(
        [0.14, height, 0.034],
        [
          shelfX,
          shelfY + SHELF.thickness / 2 + height / 2,
          shelfZ - SHELF.length / 2 + 0.05 + book * 0.042,
        ],
      ),
    );
  }
  const portrait = FRAMES.portrait;
  parts.push(
    boxPart(
      [0.022, portrait.size[1], portrait.size[0]],
      [ROOM.sideWallX - 0.011, portrait.center[1], portrait.center[2]],
    ),
  );
  const print = FRAMES.print;
  parts.push(
    boxPart(
      [print.size[0], print.size[1], 0.022],
      [print.center[0], print.center[1], ROOM.rearWallZ - 0.011],
    ),
  );
  return mergeParts(parts);
}

function buildRug() {
  const [width, depth] = PROPS.rugSize;
  return place(slabPart(width, depth, 0.008, 0.06, 0.002), PROPS.rug);
}

function ResumeSheet({ preview, onOpen }: { preview: string; onOpen: () => void }) {
  const { materials } = useStudio();
  const texture = useImageTexture(preview);
  const { target, handlers } = useInteractive<Group>({
    onActivate: onOpen,
    lift: 0.05,
  });
  const [width, height] = RESUME.size;
  return (
    <group position={RESUME.position as [number, number, number]} rotation-y={RESUME.yaw}>
      <group ref={target} rotation-x={RESUME.lean} {...handlers}>
        <mesh castShadow>
          <planeGeometry args={[width, height]} />
          {texture ? (
            <meshStandardMaterial key="loaded" map={texture} roughness={0.9} />
          ) : (
            <primitive object={materials.paper} attach="material" />
          )}
        </mesh>
        {/* Backing board, so the sheet has a finished back and a real stand. */}
        <mesh position={[0, -0.004, -0.006]} material={materials.placeholder} castShadow>
          <boxGeometry args={[width + 0.016, height + 0.02, 0.008]} />
        </mesh>
      </group>
    </group>
  );
}

export function StudioProps({ resumePreview, onOpenResume }: StudioPropsProps) {
  const { materials } = useStudio();
  const geometry = useDisposable(buildPlaceholders);
  const rug = useDisposable(buildRug);
  return (
    <group name="props-placeholder">
      <mesh geometry={geometry} material={materials.placeholder} castShadow receiveShadow />
      {/* The rug is tagged so contact shadows land on it (see contact-shadows.tsx). */}
      <mesh
        geometry={rug}
        material={materials.rug}
        userData={FLOOR_SURFACE}
        receiveShadow
      />
      <ResumeSheet preview={resumePreview} onOpen={onOpenResume} />
    </group>
  );
}
