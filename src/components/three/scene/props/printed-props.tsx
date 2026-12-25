"use client";

/**
 * Everything printed in the room, from one canvas atlas: the abstract brand
 * print in its frame, the six book spines and the phone's app screen. The
 * atlas is painted from the site tokens once the site font can be drawn.
 */

import { useThree } from "@react-three/fiber";
import { useEffect } from "react";
import {
  CanvasTexture,
  LinearMipmapLinearFilter,
  MeshBasicMaterial,
  MeshStandardMaterial,
  SRGBColorSpace,
} from "three";
import { useStudio } from "../studio-context";
import { useCanvasFont } from "../use-canvas-font";
import { useDisposable } from "../use-disposable";
import { ATLAS_HEIGHT, ATLAS_WIDTH } from "./atlas";
import { paintAtlas } from "./atlas-paint";
import { buildPhoneScreen } from "./desk-objects";
import { buildAtlasProps } from "./static-geometry";

/** A phone screen is lit from behind; this is its level in both themes. */
const SCREEN_LEVEL = 0.78;

function createAtlasTexture(anisotropy: number) {
  const canvas = document.createElement("canvas");
  canvas.width = ATLAS_WIDTH;
  canvas.height = ATLAS_HEIGHT;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.anisotropy = anisotropy;
  return texture;
}

function repaint(texture: CanvasTexture, family: string) {
  paintAtlas(texture.image as HTMLCanvasElement, family);
  texture.needsUpdate = true;
}

function createScreenMaterial(map: CanvasTexture) {
  const material = new MeshBasicMaterial({ map, toneMapped: false });
  material.color.setScalar(SCREEN_LEVEL);
  material.name = "phone-screen";
  return material;
}

export function PrintedProps() {
  const { actions } = useStudio();
  const maxAnisotropy = useThree((state) => state.gl.capabilities.getMaxAnisotropy());
  const font = useCanvasFont("--font-geist-sans", "sans-serif");
  const texture = useDisposable(() => createAtlasTexture(Math.min(8, maxAnisotropy)));
  const material = useDisposable(
    () => new MeshStandardMaterial({ map: texture, roughness: 0.8, name: "props-atlas" }),
  );
  const screenMaterial = useDisposable(() => createScreenMaterial(texture));
  const printed = useDisposable(buildAtlasProps);
  const screen = useDisposable(buildPhoneScreen);

  // Paint at once with the fallback face, again when the web font arrives.
  useEffect(() => {
    repaint(texture, font.family);
    actions.invalidate();
  }, [texture, font.family, font.ready, actions]);

  return (
    <>
      <mesh geometry={printed} material={material} receiveShadow />
      <mesh geometry={screen} material={screenMaterial} />
    </>
  );
}
