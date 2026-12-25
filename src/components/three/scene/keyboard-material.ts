/**
 * Materials of the keyboard.
 *
 * The caps are one instanced draw call, so everything that differs from key
 * to key (size, legend, tone) has to be decided in the shader: the standard
 * material is patched to stretch the shared cap to each key's footprint and
 * to print the key's atlas cell on its top face. The legend is also added to
 * the emissive term, scaled by the backlight, which is what makes the board
 * read as backlit once the room goes dark.
 */

import {
  AdditiveBlending,
  CanvasTexture,
  Color,
  LinearFilter,
  MeshBasicMaterial,
  MeshDepthMaterial,
  NoColorSpace,
  RGBADepthPacking,
  Vector2,
  type MeshStandardMaterial,
  type Texture,
  type WebGLProgramParametersWithUniforms,
} from "three";
import { ATLAS_CELL } from "./keyboard-atlas";
import { CAP_DEPTH, CAP_WIDTH, HALO_SIZE, haloFalloff } from "./keyboard-geometry";
import type { PaletteMix } from "./palette";

const STRETCH_PARS = /* glsl */ `
  attribute vec2 aStretch;
  attribute vec4 aKey;
`;
const STRETCH = /* glsl */ `
  #include <begin_vertex>
  transformed.xz += aStretch * aKey.xy;
`;

type CapUniforms = {
  uLegend: { value: Texture };
  uLegendColor: { value: Color };
  uAccent: { value: Color };
  uBacklight: { value: number };
  uCapSize: { value: Vector2 };
  uCell: { value: number };
};

function patchCaps(shader: WebGLProgramParametersWithUniforms, uniforms: CapUniforms) {
  Object.assign(shader.uniforms, uniforms);
  shader.vertexShader = shader.vertexShader
    .replace(
      "#include <common>",
      /* glsl */ `#include <common>
      ${STRETCH_PARS}
      attribute float aTone;
      uniform vec2 uCapSize;
      varying vec2 vCapUv;
      varying vec2 vCell;
      varying float vTop;
      varying float vTone;`,
    )
    .replace(
      "#include <begin_vertex>",
      /* glsl */ `${STRETCH}
      vCapUv = transformed.xz / uCapSize + 0.5;
      vCell = aKey.zw;
      vTop = step(0.99, normal.y);
      vTone = aTone;`,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace(
      "#include <common>",
      /* glsl */ `#include <common>
      uniform sampler2D uLegend;
      uniform vec3 uLegendColor;
      uniform vec3 uAccent;
      uniform float uBacklight;
      uniform float uCell;
      varying vec2 vCapUv;
      varying vec2 vCell;
      varying float vTop;
      varying float vTone;
      float capInk;
      vec3 capInkColor;`,
    )
    .replace(
      "#include <color_fragment>",
      /* glsl */ `#include <color_fragment>
      // Outside the 0..1 square a wide key is past its legend cell.
      vec2 capInside = step(vec2(0.0), vCapUv) * step(vCapUv, vec2(1.0));
      capInk = texture2D(uLegend, vCell + clamp(vCapUv, 0.0, 1.0) * uCell).r
        * capInside.x * capInside.y * vTop;
      float capAccent = step(1.5, vTone);
      float capModifier = step(0.5, vTone) * (1.0 - capAccent);
      vec3 capBase = diffuseColor.rgb;
      // The accent key swaps the two colours, so its legend stays readable.
      capInkColor = mix(uLegendColor, capBase, capAccent);
      diffuseColor.rgb = mix(capBase * (1.0 - 0.17 * capModifier), uAccent, capAccent);
      diffuseColor.rgb = mix(diffuseColor.rgb, capInkColor, capInk);`,
    )
    .replace(
      "#include <emissivemap_fragment>",
      /* glsl */ `#include <emissivemap_fragment>
      totalEmissiveRadiance += capInkColor * capInk * uBacklight * (1.0 - capAccent)
        + uAccent * capAccent * (1.0 - capInk) * uBacklight * 0.22;`,
    );
}

function patchCapDepth(shader: WebGLProgramParametersWithUniforms) {
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", `#include <common>\n${STRETCH_PARS}`)
    .replace("#include <begin_vertex>", STRETCH);
}

export type CapMaterials = {
  material: MeshStandardMaterial;
  /** Shadow pass twin, so wide keys cast the shadow of their real shape. */
  depth: MeshDepthMaterial;
  uniforms: CapUniforms;
  dispose: () => void;
};

export function createCapMaterials(base: MeshStandardMaterial, legend: Texture): CapMaterials {
  const uniforms: CapUniforms = {
    uLegend: { value: legend },
    uLegendColor: { value: new Color() },
    uAccent: { value: new Color() },
    uBacklight: { value: 0 },
    uCapSize: { value: new Vector2(CAP_WIDTH, CAP_DEPTH) },
    uCell: { value: ATLAS_CELL },
  };
  const material = base.clone();
  material.name = "studio-keycaps";
  // Matte PBT. Rougher than it sounds: the lamp sits opposite the camera,
  // and anything glossier turns the dark caps into copper mirrors at night.
  material.roughness = 0.84;
  material.onBeforeCompile = (shader) => patchCaps(shader, uniforms);
  material.customProgramCacheKey = () => "studio-keycaps";
  const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  depth.onBeforeCompile = patchCapDepth;
  depth.customProgramCacheKey = () => "studio-keycaps-depth";
  return {
    material,
    depth,
    uniforms,
    dispose() {
      material.dispose();
      depth.dispose();
    },
  };
}

/** Brushed aluminium tray. */
export function createCaseMaterial(base: MeshStandardMaterial): MeshStandardMaterial {
  const material = base.clone();
  material.name = "studio-keyboard-case";
  material.roughness = 0.38;
  material.metalness = 0.72;
  return material;
}

function createGlowTexture(): CanvasTexture {
  const width = 128;
  const height = 64;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = NoColorSpace;
  texture.minFilter = LinearFilter;
  texture.generateMipmaps = false;
  if (!context) return texture;
  const image = context.createImageData(width, height);
  for (let row = 0; row < height; row++) {
    for (let column = 0; column < width; column++) {
      const x = ((column + 0.5) / width - 0.5) * HALO_SIZE[0];
      const z = ((row + 0.5) / height - 0.5) * HALO_SIZE[1];
      const level = Math.round(haloFalloff(x, z) * 255);
      const offset = (row * width + column) * 4;
      image.data[offset] = level;
      image.data[offset + 1] = level;
      image.data[offset + 2] = level;
      image.data[offset + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  return texture;
}

export type GlowMaterial = { material: MeshBasicMaterial; dispose: () => void };

export function createGlowMaterial(): GlowMaterial {
  const map = createGlowTexture();
  const material = new MeshBasicMaterial({
    map,
    vertexColors: true,
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  material.name = "studio-keyboard-glow";
  return {
    material,
    dispose() {
      material.dispose();
      map.dispose();
    },
  };
}

/** Light that leaks between the caps, relative to a lit legend. */
const GLOW_LEVEL = 0.16;

/** Retint the keyboard from the blended palette; returns the backlight. */
export function applyKeyboardPalette(
  palette: PaletteMix,
  caps: CapMaterials,
  body: MeshStandardMaterial,
  glow: MeshBasicMaterial,
): number {
  const { keycap, keyLegend, keyboardCase, signal } = palette.colors;
  const backlight = palette.scalars.keyBacklight;
  caps.material.color.setRGB(keycap.r, keycap.g, keycap.b);
  caps.uniforms.uLegendColor.value.setRGB(keyLegend.r, keyLegend.g, keyLegend.b);
  caps.uniforms.uAccent.value.setRGB(signal.r, signal.g, signal.b);
  caps.uniforms.uBacklight.value = backlight * 1.5;
  body.color.setRGB(keyboardCase.r, keyboardCase.g, keyboardCase.b);
  const level = backlight * GLOW_LEVEL;
  glow.color.setRGB(keyLegend.r * level, keyLegend.g * level, keyLegend.b * level);
  return backlight;
}
