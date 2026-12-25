/**
 * Materials of the desk lamp and the one function that drives them.
 *
 * `applyLamp` is the only place that writes to the lamp's lights and
 * materials. It lives outside the component because the React Compiler lint
 * rules forbid assigning to objects a hook returned, and because every value
 * here is a pure function of the blended palette and the hover amount.
 */

import {
  AdditiveBlending,
  Color,
  DoubleSide,
  MeshBasicMaterial,
  ShaderMaterial,
  type Mesh,
  type MeshStandardMaterial,
  type PointLight,
  type SpotLight,
} from "three";
import { lerp } from "../math";
import type { PaletteMix } from "../palette";
import {
  FILL_CANDELA,
  SPOT_CANDELA,
  beamLevel,
  glowLevel,
  spotLevel,
} from "./lamp-light";

/** Grey of the cold bulb and reflector, before the per-vertex weights. */
const COLD_GLOW = 0.3;
/** Gain on the warm colour at full level; the bulb's weight clips it white. */
const HOT_GLOW = 1.25;
/** Peak opacity of the visible beam. */
const BEAM_OPACITY = 0.2;
/** A hovered lamp brightens its enamel by this much. */
const HOVER_TINT = 0.28;
/**
 * The lime signal is a screen colour; as paint in a dim room it would look
 * lit from within, so the enamel is this much darker in the dark theme.
 */
const NIGHT_ENAMEL = 0.58;

/**
 * The enamel: the site's signal colour, multiplied by the vertex colours of
 * the body (white enamel, dark hardware). The shared signal material glows
 * with the key backlight; a lamp body must not, so the clone has no emissive.
 */
export function createBodyMaterial(signal: MeshStandardMaterial) {
  const material = signal.clone();
  material.name = "lamp-body";
  material.vertexColors = true;
  material.roughness = 0.36;
  material.metalness = 0.12;
  material.emissive = new Color(0, 0, 0);
  material.emissiveIntensity = 0;
  return material;
}

/** Bulb, socket and reflector: unlit, driven past white when the lamp is on. */
export function createGlowMaterial() {
  const material = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  material.name = "lamp-glow";
  return material;
}

/**
 * The beam: additive, brightest at the rim, gone before the desk, and faded
 * where the cone is seen edge-on so it has no hard silhouette.
 */
export function createBeamMaterial() {
  const material = new ShaderMaterial({
    uniforms: {
      uColor: { value: new Color(1, 1, 1) },
      uOpacity: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        vUv = uv;
        vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vView = normalize(-viewPosition.xyz);
        gl_Position = projectionMatrix * viewPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        float facing = abs(dot(normalize(vNormal), normalize(vView)));
        float edge = smoothstep(0.0, 0.8, facing);
        float reach = pow(clamp(vUv.y, 0.0, 1.0), 1.7);
        gl_FragColor = vec4(uColor, uOpacity * edge * reach);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
  });
  material.name = "lamp-beam";
  return material;
}

export type LampParts = {
  spot: SpotLight | null;
  fill: PointLight | null;
  beam: Mesh | null;
  body: MeshStandardMaterial;
  glow: MeshBasicMaterial;
  beamMaterial: ShaderMaterial;
};

/** Set every light and material of the lamp for this palette and hover. */
export function applyLamp(parts: LampParts, palette: PaletteMix, hover: number) {
  const warm = palette.colors.lampWarm;
  const signal = palette.colors.signal;
  const level = palette.scalars.lampLevel;
  const light = spotLevel(level);

  if (parts.spot) {
    parts.spot.color.setRGB(warm.r, warm.g, warm.b);
    parts.spot.intensity = light * SPOT_CANDELA;
  }
  if (parts.fill) {
    parts.fill.color.setRGB(warm.r, warm.g, warm.b);
    parts.fill.intensity = light * FILL_CANDELA;
  }

  const glow = glowLevel(level, hover);
  parts.glow.color.setRGB(
    lerp(COLD_GLOW, warm.r * HOT_GLOW, glow),
    lerp(COLD_GLOW, warm.g * HOT_GLOW, glow),
    lerp(COLD_GLOW, warm.b * HOT_GLOW, glow),
  );

  const beam = beamLevel(level);
  if (parts.beam) parts.beam.visible = beam > 0.002;
  const uniforms = parts.beamMaterial.uniforms;
  (uniforms.uColor!.value as Color).setRGB(warm.r, warm.g, warm.b);
  uniforms.uOpacity!.value = beam * BEAM_OPACITY;

  const tint = lerp(1, NIGHT_ENAMEL, palette.darkness) * (1 + HOVER_TINT * hover);
  parts.body.color.setRGB(signal.r * tint, signal.g * tint, signal.b * tint);
}
