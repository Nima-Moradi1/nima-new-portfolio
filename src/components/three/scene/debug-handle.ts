/**
 * Development-only handle for screenshots and tests: `window.__studio`.
 *
 * It is installed through a dynamic import behind a NODE_ENV check (see
 * studio-scene.tsx), so neither this file nor the global exists in a
 * production build. Nothing in the product may depend on it.
 */

import type { RootState } from "@react-three/fiber";
import { Vector3, type PerspectiveCamera } from "three";
import type { Vec3 } from "./layout";
import type { Tier } from "./quality";
import { holdClock, noteActivity, setClock, type StudioRuntime } from "./runtime";
import {
  ANCHORS,
  CAMERA,
  CAMERA_PRESETS,
  ORBIT,
  type AnchorName,
  type PresetName,
} from "./views";

export type StudioDebugInfo = {
  /** Draw calls of the last rendered frame, shadow passes included. */
  calls: number;
  triangles: number;
  geometries: number;
  textures: number;
  programs: number;
  tier: Tier;
  frame: number;
  /** Typing clock in seconds. */
  time: number;
  running: boolean;
  darkness: number;
};

export type StudioDebugHandle = {
  ready: true;
  /** Place the camera freely; orbit limits are lifted until `setView("default")`. */
  setCamera: (position: Vec3, target: Vec3, fov?: number) => void;
  setView: (preset: PresetName) => void;
  views: () => PresetName[];
  /** Jump the typing clock (seconds since the script started). */
  setTime: (seconds: number) => void;
  /** Freeze or release the typing clock. */
  pause: () => void;
  resume: () => void;
  info: () => StudioDebugInfo;
  /** Client (viewport) coordinates of a named anchor on a real object. */
  project: (name: AnchorName) => { x: number; y: number; visible: boolean };
  anchors: () => AnchorName[];
  /** The React Three Fiber root state (gl, scene, camera), for debugging. */
  root: () => RootState;
};

declare global {
  interface Window {
    __studio?: StudioDebugHandle;
    /** Force a quality tier before the canvas is created (development). */
    __STUDIO_TIER__?: Tier;
  }
}

type OrbitLike = {
  target: Vector3;
  minAzimuthAngle: number;
  maxAzimuthAngle: number;
  minPolarAngle: number;
  maxPolarAngle: number;
  update: () => void;
};

type InstallOptions = {
  get: () => RootState;
  runtime: StudioRuntime;
  tier: Tier;
};

export function installDebugHandle({ get, runtime, tier }: InstallOptions) {
  const point = new Vector3();

  const place = (position: Vec3, target: Vec3, fov: number, limited: boolean) => {
    const state = get();
    const camera = state.camera as PerspectiveCamera;
    const controls = state.controls as unknown as OrbitLike | null;
    if (controls) {
      controls.minAzimuthAngle = limited ? ORBIT.minAzimuth : -Infinity;
      controls.maxAzimuthAngle = limited ? ORBIT.maxAzimuth : Infinity;
      controls.minPolarAngle = limited ? ORBIT.minPolar : 0;
      controls.maxPolarAngle = limited ? ORBIT.maxPolar : Math.PI;
      controls.target.set(target[0], target[1], target[2]);
    }
    camera.position.set(position[0], position[1], position[2]);
    camera.fov = fov;
    camera.updateProjectionMatrix();
    if (controls) controls.update();
    else camera.lookAt(target[0], target[1], target[2]);
    state.invalidate();
  };

  const handle: StudioDebugHandle = {
    ready: true,
    setCamera: (position, target, fov = CAMERA.fov) =>
      place(position, target, fov, false),
    setView: (preset) => {
      const view = CAMERA_PRESETS[preset];
      if (!view) throw new Error(`Unknown view "${preset}"`);
      place(view.position, view.target, view.fov, preset === "default");
    },
    views: () => Object.keys(CAMERA_PRESETS) as PresetName[],
    setTime: (seconds) => {
      setClock(runtime, seconds);
      get().invalidate();
    },
    pause: () => {
      holdClock(runtime, true);
      get().invalidate();
    },
    resume: () => {
      holdClock(runtime, false);
      noteActivity(runtime, performance.now());
      get().invalidate();
    },
    info: () => {
      const { gl } = get();
      return {
        calls: gl.info.render.calls,
        triangles: gl.info.render.triangles,
        geometries: gl.info.memory.geometries,
        textures: gl.info.memory.textures,
        programs: gl.info.programs?.length ?? 0,
        tier,
        frame: runtime.frame,
        time: runtime.clock.time,
        running: runtime.running,
        darkness: runtime.darkness,
      };
    },
    project: (name) => {
      const anchor = ANCHORS[name];
      if (!anchor) throw new Error(`Unknown anchor "${name}"`);
      const { camera, gl, scene } = get();
      point.set(anchor[0], anchor[1], anchor[2]);
      // Anchors are in room space; the stage adds the pointer parallax.
      scene.getObjectByName("stage")?.localToWorld(point);
      camera.updateMatrixWorld();
      point.project(camera);
      const bounds = gl.domElement.getBoundingClientRect();
      return {
        x: bounds.left + ((point.x + 1) / 2) * bounds.width,
        y: bounds.top + ((1 - point.y) / 2) * bounds.height,
        visible: Math.abs(point.x) <= 1 && Math.abs(point.y) <= 1 && point.z < 1,
      };
    },
    anchors: () => Object.keys(ANCHORS) as AnchorName[],
    root: get,
  };

  window.__studio = handle;
  return () => {
    if (window.__studio === handle) delete window.__studio;
  };
}
