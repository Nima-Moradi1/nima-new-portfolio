"use client";

/**
 * The objects that make the room his: the résumé on its easel, the framed
 * portrait and the brand print, the shelf with his books, the mug, phone,
 * notebook, headphones, the plant and the rug.
 *
 * Draw calls: one vertex-coloured mesh for some forty static objects, one
 * atlas-textured mesh for everything printed, the phone screen, the rug,
 * the mug and its steam, the résumé sheet and the portrait photo.
 * Interactive are the sheet (résumé dialog), the portrait (About section)
 * and the mug (steam); each goes through `useInteractive`.
 */

import { useFrame, useThree } from "@react-three/fiber";
import { useRef } from "react";
import type { CanvasTexture, MeshStandardMaterial } from "three";
import { FLOOR_SURFACE } from "../contact-shadows";
import { useStudio } from "../studio-context";
import { useDisposable } from "../use-disposable";
import { CoffeeMug } from "./coffee-mug";
import { Portrait } from "./portrait";
import { PrintedProps } from "./printed-props";
import { ResumeSheet } from "./resume-sheet";
import { buildRug, createRugTexture } from "./rug";
import { buildPaintedProps } from "./static-geometry";

export type StudioPropsProps = {
  /** URL of the résumé preview image; read at runtime, never baked. */
  resumePreview: string;
  /** URL of the owner's portrait for the wall frame. */
  portrait: string;
  onOpenResume: () => void;
  /** Scroll to the About section (the framed portrait). */
  onOpenAbout: () => void;
};

/** The shared rug material with the weave on it; retinted by the caller. */
function createRugMaterial(base: MeshStandardMaterial, weave: CanvasTexture) {
  const material = base.clone();
  material.name = "props-rug";
  material.map = weave;
  return material;
}

function Rug() {
  const { materials, runtime } = useStudio();
  const maxAnisotropy = useThree((state) => state.gl.capabilities.getMaxAnisotropy());
  const geometry = useDisposable(buildRug);
  const weave = useDisposable(() => createRugTexture(Math.min(8, maxAnisotropy)));
  const material = useDisposable(() => createRugMaterial(materials.rug, weave));
  const applied = useRef(-1);

  useFrame(() => {
    if (applied.current === runtime.paletteVersion) return;
    applied.current = runtime.paletteVersion;
    const { r, g, b } = runtime.palette.colors.rug;
    material.color.setRGB(r, g, b);
  });

  // Tagged so the contact shadows land on the rug instead of under it.
  return (
    <mesh geometry={geometry} material={material} userData={FLOOR_SURFACE} receiveShadow />
  );
}

export function StudioProps({
  resumePreview,
  portrait,
  onOpenResume,
  onOpenAbout,
}: StudioPropsProps) {
  const { materials } = useStudio();
  const painted = useDisposable(buildPaintedProps);
  return (
    <group name="props">
      <mesh geometry={painted} material={materials.painted} castShadow receiveShadow />
      <PrintedProps />
      <Rug />
      <CoffeeMug />
      <ResumeSheet preview={resumePreview} onOpen={onOpenResume} />
      <Portrait url={portrait} onOpen={onOpenAbout} />
    </group>
  );
}
