/**
 * The mug and its steam. The mug is one glazed mesh modelled around its
 * foot; the steam is an open cone with a small shader, drawn on the
 * decoration layer so it leaves no contact shadow and catches no click.
 */

import { CylinderGeometry, DoubleSide, ShaderMaterial, type BufferGeometry } from "three";
import { mergeParts } from "../geometry";
import { lathePart, torusPart, type Profile } from "./parts";

export const MUG_HEIGHT = 0.095;

/** Outside wall up to the lip, then down the inside to the floor of the cup. */
const MUG: Profile = [
  [0, 0],
  [0.033, 0],
  [0.0365, 0.003],
  [0.0388, 0.012],
  [0.04, 0.04],
  [0.04, 0.09],
  [0.0394, 0.0938],
  [0.038, MUG_HEIGHT],
  [0.0366, 0.0938],
  [0.036, 0.09],
  [0.0355, 0.014],
  [0.03, 0.008],
  [0, 0.008],
];

/** Body and handle, foot centre at the origin, handle towards +Z. */
export function buildMug(detail: number): BufferGeometry {
  const segments = Math.round(40 * detail);
  return mergeParts([
    lathePart(MUG, segments),
    // A half ring turned on its side, its ends sunk into the wall.
    torusPart(0.025, 0.0056, [0, 0.05, 0.0375], [0, -Math.PI / 2, -Math.PI / 2], Math.PI, Math.round(20 * detail)),
  ]);
}

const STEAM_HEIGHT = 0.13;

export function buildSteam(): BufferGeometry {
  const cone = new CylinderGeometry(0.034, 0.02, STEAM_HEIGHT, 20, 6, true);
  return cone.translate(0, MUG_HEIGHT + STEAM_HEIGHT / 2 - 0.008, 0);
}

/** Peak opacity of the steam. */
export const STEAM_OPACITY = 0.3;

/** Wisps that rise and sway; `uTime` is the scene's ambient clock. */
export function createSteamMaterial() {
  const material = new ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uOpacity: { value: STEAM_OPACITY } },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        vUv = uv;
        vec3 moved = position;
        float sway = uv.y * uv.y;
        moved.x += sin(uTime * 0.9 + position.y * 26.0) * 0.006 * sway;
        moved.z += cos(uTime * 0.7 + position.y * 21.0) * 0.006 * sway;
        vec4 viewPosition = modelViewMatrix * vec4(moved, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vView = normalize(-viewPosition.xyz);
        gl_Position = projectionMatrix * viewPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        float facing = abs(dot(normalize(vNormal), normalize(vView)));
        float edge = smoothstep(0.05, 0.85, facing);
        float turn = vUv.x * 6.2832;
        float wisp = 0.5 + 0.5 * sin(turn * 2.0 + vUv.y * 5.0 - uTime * 1.1);
        wisp *= 0.55 + 0.45 * sin(turn * 3.0 - vUv.y * 8.0 + uTime * 0.7);
        float rise = smoothstep(0.0, 0.22, vUv.y) * (1.0 - smoothstep(0.4, 1.0, vUv.y));
        gl_FragColor = vec4(vec3(1.0), uOpacity * edge * rise * wisp);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
  });
  material.name = "mug-steam";
  return material;
}
