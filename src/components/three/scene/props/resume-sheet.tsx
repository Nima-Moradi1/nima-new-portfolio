"use client";

/**
 * The résumé on its easel. The sheet is textured at runtime from the image
 * the site already serves as the résumé preview, so it always shows the
 * current document and nothing is baked into the scene. Clicking it opens
 * the résumé dialog; the DOM "Open résumé" button does the same.
 *
 * The sheet is a plane with a belly and a lifted corner, held by the clip
 * of the easel (see desk-objects.ts), so it reads as paper and not as a
 * screen.
 */

import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import { PlaneGeometry, type Group, type MeshStandardMaterial } from "three";
import { RESUME } from "../layout";
import { clamp01 } from "../math";
import { useStudio } from "../studio-context";
import { useDisposable } from "../use-disposable";
import { useImageTexture } from "../use-image-texture";
import { useInteractive } from "../use-interactive";

/** How far the free corner lifts off the board, and the belly of the page. */
const CURL = 0.017;
const BELLY = 0.0022;
/** Paper has no light of its own; these keep the text readable. */
const NIGHT_GLOW = 0.1;
const HOVER_GLOW = 0.16;

function buildSheet(): PlaneGeometry {
  const [width, height] = RESUME.size;
  const sheet = new PlaneGeometry(width, height, 10, 14);
  const positions = sheet.getAttribute("position");
  const uv = sheet.getAttribute("uv");
  for (let i = 0; i < positions.count; i++) {
    const u = uv.getX(i);
    const v = uv.getY(i);
    // The lower corner away from the clip is the one that lifts.
    const corner = clamp01((u + (1 - v) - 1.42) / 0.58);
    positions.setZ(i, CURL * corner * corner + BELLY * Math.sin(Math.PI * v));
  }
  sheet.computeVertexNormals();
  return sheet;
}

export type ResumeSheetProps = {
  /** URL of the résumé preview image. */
  preview: string;
  onOpen: () => void;
};

export function ResumeSheet({ preview, onOpen }: ResumeSheetProps) {
  const { materials, runtime } = useStudio();
  const texture = useImageTexture(preview);
  const { target, handlers, hover } = useInteractive<Group>({
    onActivate: onOpen,
    lift: 0.04,
  });
  const sheet = useDisposable(buildSheet);
  const material = useRef<MeshStandardMaterial>(null);
  const applied = useRef({ version: -1, hover: -1 });

  useFrame(() => {
    const page = material.current;
    const last = applied.current;
    if (!page) {
      last.version = -1;
      return;
    }
    if (last.version === runtime.paletteVersion && last.hover === hover.current) {
      return;
    }
    last.version = runtime.paletteVersion;
    last.hover = hover.current;
    page.emissiveIntensity =
      NIGHT_GLOW * runtime.palette.darkness + HOVER_GLOW * hover.current;
  });

  return (
    <group
      name="resume"
      position={RESUME.position as [number, number, number]}
      rotation-y={RESUME.yaw}
    >
      <group ref={target} rotation-x={RESUME.lean} {...handlers}>
        <mesh geometry={sheet} receiveShadow>
          {texture ? (
            <meshStandardMaterial
              key="loaded"
              ref={material}
              map={texture}
              emissiveMap={texture}
              emissive="#ffffff"
              emissiveIntensity={0}
              roughness={0.9}
            />
          ) : (
            <primitive object={materials.paper} attach="material" />
          )}
        </mesh>
      </group>
    </group>
  );
}
