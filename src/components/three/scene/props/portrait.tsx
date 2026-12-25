"use client";

/**
 * The framed photograph on the side wall: his real portrait, which anchors
 * the stylised character to the person. The frame and its mount are part of
 * the merged props mesh (wall-objects.ts); this is the picture inside it.
 * Clicking it scrolls the page to the About section, where the same photo
 * and its text alternative live, so the click needs no extra DOM control.
 */

import { useFrame } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import type { Group, MeshStandardMaterial, Texture } from "three";
import { FRAMES } from "../layout";
import { useStudio } from "../studio-context";
import { useImageTexture } from "../use-image-texture";
import { useInteractive } from "../use-interactive";
import { coverCrop } from "./framing";
import { PICTURE_OFFSET, WALL_YAW, frameOpening } from "./wall-objects";

/** His face is right of centre in the photo; keep it in the opening. */
const FOCUS_X = 0.62;
const HOVER_GLOW = 0.22;

const FRAME = FRAMES.portrait;
const [OPENING_WIDTH, OPENING_HEIGHT] = frameOpening(FRAME.size);
const POSITION: [number, number, number] = [
  FRAME.center[0] - PICTURE_OFFSET,
  FRAME.center[1],
  FRAME.center[2],
];

/** Scale the photo to cover the opening instead of stretching it. */
function fitPhoto(texture: Texture) {
  const image = texture.image as { width: number; height: number };
  const crop = coverCrop(
    image.width / image.height,
    OPENING_WIDTH / OPENING_HEIGHT,
    FOCUS_X,
  );
  texture.repeat.set(crop.repeatX, crop.repeatY);
  texture.offset.set(crop.offsetX, crop.offsetY);
}

export type PortraitProps = {
  /** URL of the photograph. */
  url: string;
  onOpen: () => void;
};

export function Portrait({ url, onOpen }: PortraitProps) {
  const { materials, actions } = useStudio();
  const texture = useImageTexture(url);
  const { target, handlers, hover } = useInteractive<Group>({
    onActivate: onOpen,
    // The frame is part of another mesh, so the picture must not grow out
    // of it; the photo brightens instead.
    lift: 0,
  });
  const material = useRef<MeshStandardMaterial>(null);
  const applied = useRef(-1);

  useEffect(() => {
    if (!texture) return;
    fitPhoto(texture);
    actions.invalidate();
  }, [texture, actions]);

  useFrame(() => {
    const photo = material.current;
    if (!photo) {
      applied.current = -1;
      return;
    }
    if (applied.current === hover.current) return;
    applied.current = hover.current;
    photo.emissiveIntensity = HOVER_GLOW * hover.current;
  });

  return (
    <group name="portrait" position={POSITION} rotation-y={WALL_YAW[FRAME.wall]}>
      <group ref={target} {...handlers}>
        <mesh receiveShadow>
          <planeGeometry args={[OPENING_WIDTH, OPENING_HEIGHT]} />
          {texture ? (
            <meshStandardMaterial
              key="loaded"
              ref={material}
              map={texture}
              emissiveMap={texture}
              emissive="#ffffff"
              emissiveIntensity={0}
              roughness={0.55}
            />
          ) : (
            <primitive object={materials.paper} attach="material" />
          )}
        </mesh>
        {/* The whole frame is the click target, not only the photo. */}
        <mesh visible={false} position={[0, 0, -0.002]}>
          <boxGeometry args={[FRAME.size[0], FRAME.size[1], 0.03]} />
        </mesh>
      </group>
    </group>
  );
}
