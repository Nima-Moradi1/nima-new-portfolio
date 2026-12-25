"use client";

import { useThree } from "@react-three/fiber";
import { useEffect, useRef, useState } from "react";
import { SRGBColorSpace, TextureLoader, type Texture } from "three";
import { useStudio } from "./studio-context";

/**
 * Load an image from `public/` as an sRGB texture without suspending.
 * Returns null until it has loaded (render a neutral surface meanwhile),
 * holds the scene's ready signal while it loads, requests a frame when it
 * arrives and disposes it on unmount. Used for the résumé sheet and the
 * portrait, which must always show the current files.
 */
export function useImageTexture(url: string): Texture | null {
  const { actions } = useStudio();
  const maxAnisotropy = useThree((state) =>
    state.gl.capabilities.getMaxAnisotropy(),
  );
  const [loaded, setLoaded] = useState<{ url: string; texture: Texture } | null>(
    null,
  );
  const release = useRef<(() => void) | null>(null);

  useEffect(() => {
    let cancelled = false;
    let texture: Texture | null = null;
    const done = actions.beginLoad();
    release.current = done;
    new TextureLoader().load(
      url,
      (result) => {
        if (cancelled) {
          result.dispose();
          return;
        }
        texture = result;
        result.colorSpace = SRGBColorSpace;
        result.anisotropy = Math.min(8, maxAnisotropy);
        setLoaded({ url, texture: result });
      },
      undefined,
      // A missing image is not fatal: the surface keeps its plain material.
      done,
    );
    return () => {
      cancelled = true;
      done();
      texture?.dispose();
    };
  }, [url, maxAnisotropy, actions]);

  // Release the hold only after React has committed the textured material,
  // so the frame that reports "ready" already shows the image.
  useEffect(() => {
    if (!loaded) return;
    release.current?.();
    actions.invalidate();
  }, [loaded, actions]);

  return loaded && loaded.url === url ? loaded.texture : null;
}
