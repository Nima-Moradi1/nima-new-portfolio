/**
 * Shared, hoisted materials for the whole scene.
 *
 * One set is created per canvas mount and disposed on unmount. Modules take
 * what they need from `useStudio().materials` instead of declaring their own,
 * which keeps the shader program count low and lets one function retint the
 * room when the theme tweens.
 *
 * Rules for modules:
 * - Never mutate a shared material. If you need a variant (a map, another
 *   roughness), clone it in `useMemo` and dispose the clone on unmount.
 * - `painted` multiplies a per-vertex `color` attribute; only use it with
 *   geometry that has one (see `paint` in geometry.ts).
 * - `placeholder` is for scaffolding only and must not ship.
 */

import {
  Color,
  MeshStandardMaterial,
  type Texture,
  type MeshStandardMaterialParameters,
} from "three";
import type { ColorKey, PaletteMix } from "./palette";
import {
  createGrainTexture,
  createPlaceholderTexture,
  createPlankTexture,
} from "./textures";

type Spec = {
  /** Palette colour this material follows. */
  color: ColorKey;
  roughness: number;
  metalness?: number;
  extra?: MeshStandardMaterialParameters;
};

const SPECS = {
  wall: { color: "wall", roughness: 0.94, extra: { vertexColors: true } },
  floor: { color: "floor", roughness: 0.62 },
  trim: { color: "trim", roughness: 0.55 },
  deskTop: { color: "deskTop", roughness: 0.46 },
  deskFrame: { color: "deskFrame", roughness: 0.42, metalness: 0.55 },
  deskMat: { color: "deskMat", roughness: 0.97 },
  rug: { color: "rug", roughness: 1 },
  wood: { color: "wood", roughness: 0.55 },
  woodLight: { color: "woodLight", roughness: 0.6 },
  woodDark: { color: "woodDark", roughness: 0.5 },
  metal: { color: "metal", roughness: 0.3, metalness: 0.9 },
  metalDark: { color: "metalDark", roughness: 0.4, metalness: 0.7 },
  plasticDark: { color: "plasticDark", roughness: 0.45 },
  plasticLight: { color: "plasticLight", roughness: 0.5 },
  rubber: { color: "rubber", roughness: 0.9 },
  fabric: { color: "fabric", roughness: 0.96 },
  fabricDark: { color: "fabricDark", roughness: 0.96 },
  paper: { color: "paperWhite", roughness: 0.85 },
  ceramic: { color: "ceramic", roughness: 0.28 },
  leaf: { color: "leaf", roughness: 0.7 },
  leafDark: { color: "leafDark", roughness: 0.75 },
  terracotta: { color: "terracotta", roughness: 0.86 },
  skin: { color: "skin", roughness: 0.62 },
  skinShade: { color: "skinShade", roughness: 0.66 },
  hair: { color: "hair", roughness: 0.64 },
  shirt: { color: "shirt", roughness: 0.92 },
  trousers: { color: "trousers", roughness: 0.86 },
  shoe: { color: "shoe", roughness: 0.6 },
  /** The lime accent; glows a little when the room is dark. */
  signal: { color: "signal", roughness: 0.4 },
} as const satisfies Record<string, Spec>;

export type SharedMaterialName = keyof typeof SPECS;

export type StudioMaterials = Readonly<
  Record<SharedMaterialName, MeshStandardMaterial>
> & {
  /** White, vertex-coloured: for merged static meshes with several colours. */
  readonly painted: MeshStandardMaterial;
  /** Clay with coral pinstripes: marks scaffold placeholders. */
  readonly placeholder: MeshStandardMaterial;
};

export type MaterialSet = {
  materials: StudioMaterials;
  /** Retint every shared material from the blended palette. */
  apply: (mix: PaletteMix) => void;
  dispose: () => void;
};

const NAMES = Object.keys(SPECS) as SharedMaterialName[];

export function createMaterialSet(anisotropy: number): MaterialSet {
  const textures: Texture[] = [];
  const track = <T extends Texture>(texture: T) => {
    textures.push(texture);
    return texture;
  };

  const shared = {} as Record<SharedMaterialName, MeshStandardMaterial>;
  for (const name of NAMES) {
    const spec: Spec = SPECS[name];
    shared[name] = new MeshStandardMaterial({
      roughness: spec.roughness,
      metalness: spec.metalness ?? 0,
      ...spec.extra,
    });
    shared[name].name = `studio-${name}`;
  }
  shared.floor.map = track(createPlankTexture(anisotropy));
  shared.deskTop.map = track(createGrainTexture(anisotropy));
  shared.signal.emissive = new Color();

  const painted = new MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.7,
  });
  painted.name = "studio-painted";
  const placeholder = new MeshStandardMaterial({
    map: track(createPlaceholderTexture()),
    roughness: 0.8,
  });
  placeholder.name = "studio-placeholder";

  const materials: StudioMaterials = { ...shared, painted, placeholder };

  return {
    materials,
    apply(mix) {
      for (const name of NAMES) {
        const color = mix.colors[SPECS[name].color];
        shared[name].color.setRGB(color.r, color.g, color.b);
      }
      const signal = mix.colors.signal;
      shared.signal.emissive.setRGB(signal.r, signal.g, signal.b);
      shared.signal.emissiveIntensity = 0.08 + 0.5 * mix.scalars.keyBacklight;
    },
    dispose() {
      for (const name of NAMES) shared[name].dispose();
      painted.dispose();
      placeholder.dispose();
      for (const texture of textures) texture.dispose();
    },
  };
}
