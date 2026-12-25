"use client";

import { useEffect, useState } from "react";

type Disposable = { dispose: () => void };

/**
 * Create a GPU resource (geometry, material, texture) once for the lifetime
 * of the component and dispose it on unmount.
 *
 * three.js re-uploads a disposed resource if it is used again, so the extra
 * mount/unmount pass of React Strict Mode is harmless. For a resource that
 * depends on props, use `useMemo` with an effect cleanup instead.
 */
export function useDisposable<T extends Disposable>(factory: () => T): T {
  const [value] = useState(factory);
  useEffect(() => () => value.dispose(), [value]);
  return value;
}
