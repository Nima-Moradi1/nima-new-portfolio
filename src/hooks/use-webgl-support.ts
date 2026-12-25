"use client";

import { useSyncExternalStore } from "react";

type WebGLProbe = {
  supported: boolean;
  /** Unmasked renderer string, when the browser exposes it. */
  renderer: string | null;
};

let cachedProbe: WebGLProbe | undefined;

function probeWebGL(): WebGLProbe {
  if (cachedProbe) return cachedProbe;

  let supported = false;
  let renderer: string | null = null;
  try {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
    supported = Boolean(context);
    if (context) {
      const info = context.getExtension("WEBGL_debug_renderer_info");
      const name: unknown = info
        ? context.getParameter(info.UNMASKED_RENDERER_WEBGL)
        : context.getParameter(context.RENDERER);
      renderer = typeof name === "string" ? name : null;
      // Free the probe context right away; browsers cap live contexts.
      context.getExtension("WEBGL_lose_context")?.loseContext();
    }
  } catch {
    supported = false;
  }

  cachedProbe = { supported, renderer };
  return cachedProbe;
}

function subscribe() {
  return () => undefined;
}

function getWebGLSnapshot(): boolean {
  return probeWebGL().supported;
}

function getServerSnapshot(): null {
  return null;
}

/** `null` during server rendering and hydration, then the probe result. */
export function useWebGLSupport(): boolean | null {
  return useSyncExternalStore(subscribe, getWebGLSnapshot, getServerSnapshot);
}

/**
 * The GPU's renderer name from the same probe (client only). The 3D scene
 * uses it to start on the lowest quality tier on software rasterisers.
 */
export function getWebGLRendererName(): string | null {
  return probeWebGL().renderer;
}
