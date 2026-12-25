"use client";

/**
 * Baked contact shadows: the soft darkening where furniture meets the floor
 * and where objects meet the desk. Every tier has them; the high tier adds a
 * real shadow map on top.
 *
 * For each surface an orthographic camera looks straight up from just below
 * it and records how close the nearest thing above is. That picture is
 * blurred twice and shown on a plane just above the surface as black with
 * varying alpha. The bake runs once (and again when `shadowRevision`
 * changes), not per frame, so it costs one draw call per plane afterwards.
 *
 * Two rules for scene modules:
 * - The surface itself and thin coverings lying on it (the floor and the
 *   rug, the desk top and the desk mat) must be tagged with
 *   `userData={FLOOR_SURFACE}` or `userData={DESK_SURFACE}`. They are hidden
 *   while their own plane is baked, so shadows land on them instead of
 *   being cast by them.
 * - Only layer 0 is baked. Put light cones, glows and steam on
 *   NO_SHADOW_LAYER or they will leave a smudge on the floor.
 */

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  Color,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  OrthographicCamera,
  PlaneGeometry,
  ShaderMaterial,
  UniformsUtils,
  WebGLRenderTarget,
  type Object3D,
  type Scene,
  type WebGLRenderer,
} from "three";
import { HorizontalBlurShader } from "three/examples/jsm/shaders/HorizontalBlurShader.js";
import { VerticalBlurShader } from "three/examples/jsm/shaders/VerticalBlurShader.js";
import { NO_SHADOW_LAYER } from "./layers";
import { DESK, ROOM } from "./layout";
import { useStudio } from "./studio-context";
import { useDisposable } from "./use-disposable";

export type ContactSurface = "floor" | "desk";

/** `userData` for the floor and for coverings lying on it (the rug). */
export const FLOOR_SURFACE = { contactSurface: "floor" } as const;
/** `userData` for the desk top and for coverings lying on it (the mat). */
export const DESK_SURFACE = { contactSurface: "desk" } as const;

/** The capture camera starts this far below the surface. */
const CAPTURE_DEPTH = 0.002;

type PlaneSpec = {
  surface: ContactSurface;
  /** Height of the real surface things stand on. */
  surfaceY: number;
  /** Centre of the visible shadow plane, just above any covering. */
  center: readonly [number, number, number];
  /** Footprint: X and Z extent in metres. */
  size: readonly [number, number];
  /** Things higher than this above the plane leave no shadow. */
  reach: number;
  /** Blur radius in texels of a 256 px map. */
  blur: number;
  /**
   * Gain on the palette's contact-shadow opacity. Blurring thins out the
   * shadow of small things, so the desk needs more than the floor.
   */
  strength: number;
  /** Scales the tier's contact-shadow resolution. */
  resolutionScale: number;
};

const FLOOR_MARGIN = 0.02;
const floorMinX = -1.75;
const floorMaxX = ROOM.sideWallX - FLOOR_MARGIN;
const floorMinZ = -1.05;
const floorMaxZ = ROOM.rearWallZ - FLOOR_MARGIN;

const PLANES: readonly PlaneSpec[] = [
  {
    surface: "floor",
    surfaceY: ROOM.floorY,
    // Drawn just above the rug.
    center: [(floorMinX + floorMaxX) / 2, 0.0105, (floorMinZ + floorMaxZ) / 2],
    size: [floorMaxX - floorMinX, floorMaxZ - floorMinZ],
    reach: 1.15,
    blur: 2.4,
    strength: 1.5,
    resolutionScale: 1,
  },
  {
    surface: "desk",
    surfaceY: DESK.surfaceY,
    // Drawn just above the felt mat.
    center: [DESK.center[0], DESK.surfaceY + 0.0036, DESK.center[2]],
    size: [DESK.size[0] - 0.02, DESK.size[2] - 0.02],
    reach: 0.16,
    blur: 2.1,
    strength: 3.6,
    resolutionScale: 1,
  },
];

/** Writes "how close to the plane" into alpha; works for instanced meshes. */
function createProximityMaterial() {
  return new ShaderMaterial({
    side: DoubleSide,
    vertexShader: /* glsl */ `
      #include <common>
      #include <batching_pars_vertex>
      #include <skinning_pars_vertex>
      void main() {
        #include <batching_vertex>
        #include <skinbase_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        #include <project_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      void main() {
        // Orthographic depth is linear: 0 on the plane, 1 at "reach".
        float closeness = 1.0 - gl_FragCoord.z;
        gl_FragColor = vec4(0.0, 0.0, 0.0, pow(closeness, 1.6));
      }
    `,
  });
}

type BlurShader = typeof HorizontalBlurShader | typeof VerticalBlurShader;

function createBlurMaterial(shader: BlurShader) {
  return new ShaderMaterial({
    uniforms: UniformsUtils.clone(shader.uniforms),
    vertexShader: shader.vertexShader,
    fragmentShader: shader.fragmentShader,
    depthTest: false,
    depthWrite: false,
  });
}

function createBaker(spec: PlaneSpec, resolution: number) {
  const [width, depth] = spec.size;
  const longest = Math.max(width, depth);
  const pixelsX = Math.max(64, Math.round((resolution * width) / longest));
  const pixelsZ = Math.max(64, Math.round((resolution * depth) / longest));
  const target = new WebGLRenderTarget(pixelsX, pixelsZ);
  const scratch = new WebGLRenderTarget(pixelsX, pixelsZ, { depthBuffer: false });
  target.texture.generateMipmaps = false;
  scratch.texture.generateMipmaps = false;

  // Looks straight up: screen right is world +X, screen up is world +Z.
  const camera = new OrthographicCamera(
    -width / 2,
    width / 2,
    depth / 2,
    -depth / 2,
    0,
    spec.reach + CAPTURE_DEPTH,
  );
  camera.position.set(
    spec.center[0],
    spec.surfaceY - CAPTURE_DEPTH,
    spec.center[2],
  );
  camera.rotation.x = Math.PI / 2;
  camera.updateMatrixWorld(true);

  const geometry = new PlaneGeometry(width, depth).rotateX(Math.PI / 2);
  const material = new MeshBasicMaterial({
    map: target.texture,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    toneMapped: false,
    opacity: 0,
  });

  // A full-screen quad for the two blur passes.
  const blurQuad = new Mesh(new PlaneGeometry(2, 2));
  blurQuad.position.z = -0.5;
  blurQuad.frustumCulled = false;
  const blurCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const horizontal = createBlurMaterial(HorizontalBlurShader);
  const vertical = createBlurMaterial(VerticalBlurShader);

  return {
    spec,
    target,
    scratch,
    camera,
    geometry,
    material,
    blurQuad,
    blurCamera,
    horizontal,
    vertical,
    pixelsX,
    pixelsZ,
    dispose() {
      target.dispose();
      scratch.dispose();
      geometry.dispose();
      material.dispose();
      blurQuad.geometry.dispose();
      horizontal.dispose();
      vertical.dispose();
    },
  };
}

type Baker = ReturnType<typeof createBaker>;

const savedClear = new Color();
const hidden: Object3D[] = [];

/** Hide the tagged surface and its coverings; returns nothing, see `restore`. */
function hideSurface(scene: Scene, surface: ContactSurface) {
  scene.traverse((object) => {
    if (object.visible && object.userData.contactSurface === surface) {
      object.visible = false;
      hidden.push(object);
    }
  });
}

function restoreSurface() {
  for (const object of hidden) object.visible = true;
  hidden.length = 0;
}

function setOpacity(bakers: readonly Baker[], opacity: number) {
  for (const baker of bakers) {
    baker.material.opacity = opacity * baker.spec.strength;
  }
}

function disposeAll(bakers: readonly Baker[]) {
  for (const baker of bakers) baker.dispose();
}

/** Render and blur every plane's proximity map, then restore the renderer. */
function bake(
  gl: WebGLRenderer,
  scene: Scene,
  bakers: readonly Baker[],
  proximity: ShaderMaterial,
) {
  const background = scene.background;
  const override = scene.overrideMaterial;
  const autoShadows = gl.shadowMap.autoUpdate;
  const clearAlpha = gl.getClearAlpha();
  gl.getClearColor(savedClear);
  scene.background = null;
  gl.shadowMap.autoUpdate = false;
  gl.setClearColor(0x000000, 0);

  for (const baker of bakers) {
    scene.overrideMaterial = proximity;
    hideSurface(scene, baker.spec.surface);
    gl.setRenderTarget(baker.target);
    gl.clear();
    gl.render(scene, baker.camera);
    restoreSurface();
    scene.overrideMaterial = null;
    for (const radius of [baker.spec.blur, baker.spec.blur * 0.4]) {
      baker.blurQuad.material = baker.horizontal;
      baker.horizontal.uniforms.tDiffuse!.value = baker.target.texture;
      baker.horizontal.uniforms.h!.value = radius / 256;
      gl.setRenderTarget(baker.scratch);
      gl.render(baker.blurQuad, baker.blurCamera);
      baker.blurQuad.material = baker.vertical;
      baker.vertical.uniforms.tDiffuse!.value = baker.scratch.texture;
      // Scaled by the map's aspect so the blur is round in world space.
      baker.vertical.uniforms.v!.value =
        (radius / 256) * (baker.pixelsX / baker.pixelsZ);
      gl.setRenderTarget(baker.target);
      gl.render(baker.blurQuad, baker.blurCamera);
    }
  }

  gl.setRenderTarget(null);
  gl.setClearColor(savedClear, clearAlpha);
  gl.shadowMap.autoUpdate = autoShadows;
  scene.overrideMaterial = override;
  scene.background = background;
}

export function ContactShadows() {
  const { settings, shadowRevision, runtime } = useStudio();
  const invalidate = useThree((state) => state.invalidate);
  const enabled = settings.contactShadows;
  const resolution = settings.contactShadowResolution;

  const proximity = useDisposable(createProximityMaterial);
  const bakers = useMemo<Baker[]>(
    () =>
      enabled
        ? PLANES.map((spec) => createBaker(spec, resolution * spec.resolutionScale))
        : [],
    [enabled, resolution],
  );
  useEffect(() => () => disposeAll(bakers), [bakers]);

  const baked = useRef<{ bakers: Baker[] | null; revision: number }>({
    bakers: null,
    revision: -1,
  });
  const appliedOpacity = useRef(-1);

  useEffect(() => {
    invalidate();
  }, [bakers, shadowRevision, invalidate]);

  useFrame((state) => {
    const opacity = runtime.palette.scalars.contactShadowOpacity;
    if (appliedOpacity.current !== opacity || baked.current.bakers !== bakers) {
      appliedOpacity.current = opacity;
      setOpacity(bakers, opacity);
    }
    const last = baked.current;
    if (last.bakers === bakers && last.revision === shadowRevision) return;
    last.bakers = bakers;
    last.revision = shadowRevision;
    if (bakers.length > 0) bake(state.gl, state.scene, bakers, proximity);
  });

  return (
    <group name="contact-shadows">
      {bakers.map((baker, index) => (
        <mesh
          key={index}
          geometry={baker.geometry}
          material={baker.material}
          position={baker.spec.center as [number, number, number]}
          layers={NO_SHADOW_LAYER}
          renderOrder={1}
        />
      ))}
    </group>
  );
}
