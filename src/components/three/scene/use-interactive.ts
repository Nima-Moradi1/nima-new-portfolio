"use client";

/**
 * One interaction model for every clickable object in the scene.
 *
 *   const { target, handlers } = useInteractive<Group>({ onActivate });
 *   return <group ref={target} {...handlers}>...</group>;
 *
 * (Destructure the result as shown; the React Compiler lint rules reject
 * `hit.target` and `hit.handlers` read from one object during render.)
 *
 * The group gets: a hover state with a pointer cursor, an eased 0..1 `hover`
 * amount for highlights, a drag guard, and a frame request for every change
 * so the feedback also shows under reduced motion and with the ticker
 * paused.
 *
 * A press never blocks the camera: a drag that starts on an interactive
 * object orbits the room like a drag anywhere else, and the drag guard keeps
 * it from activating the object. On a phone the lamp, the sheet and the
 * screen cover much of the panel, so nothing may swallow a swipe.
 *
 * Every interactive object still needs a keyboard and assistive-technology
 * equivalent in the DOM (see studio-controls.tsx) or must be decorative.
 */

import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useCallback, useEffect, useMemo, useRef, type RefObject } from "react";
import type { Object3D } from "three";
import { damp } from "./math";
import { useStudio } from "./studio-context";

/** A press that travels further than this is an orbit drag, not a click. */
export const DRAG_TOLERANCE_PX = 6;

export type InteractiveOptions = {
  onActivate: () => void;
  /** CSS cursor while hovering; "pointer" by default. */
  cursor?: string;
  disabled?: boolean;
  /**
   * Scale added to `target` at full hover (0.03 = 3% larger). Set 0 to
   * handle the highlight yourself from `hover.current`.
   */
  lift?: number;
};

export type InteractiveHandlers = {
  onPointerOver: (event: ThreeEvent<PointerEvent>) => void;
  onPointerOut: (event: ThreeEvent<PointerEvent>) => void;
  onClick: (event: ThreeEvent<MouseEvent>) => void;
};

export type Interactive<T extends Object3D> = {
  /** Attach to the group that should lift on hover. */
  target: RefObject<T | null>;
  handlers: InteractiveHandlers;
  /** Eased hover amount, 0..1. Read it in `useFrame`. */
  hover: RefObject<number>;
  hovered: RefObject<boolean>;
};

/** Kept outside the hook: lint forbids writing to hook results in place. */
function setCursor(canvas: HTMLCanvasElement, cursor: string) {
  canvas.style.cursor = cursor;
}

export function useInteractive<T extends Object3D = Object3D>({
  onActivate,
  cursor = "pointer",
  disabled = false,
  lift = 0.03,
}: InteractiveOptions): Interactive<T> {
  const { reducedMotion } = useStudio();
  const invalidate = useThree((state) => state.invalidate);
  const canvas = useThree((state) => state.gl.domElement);
  const target = useRef<T | null>(null);
  const hover = useRef(0);
  const hovered = useRef(false);
  const activate = useRef(onActivate);
  useEffect(() => {
    activate.current = onActivate;
  }, [onActivate]);

  const setHovered = useCallback(
    (next: boolean) => {
      if (hovered.current === next) return;
      hovered.current = next;
      setCursor(canvas, next ? cursor : "");
      invalidate();
    },
    [canvas, cursor, invalidate],
  );

  // Leave no pointer cursor behind when the object unmounts mid-hover.
  useEffect(
    () => () => {
      if (hovered.current) setCursor(canvas, "");
    },
    [canvas],
  );

  useEffect(() => {
    if (disabled) setHovered(false);
  }, [disabled, setHovered]);

  useFrame((_, delta) => {
    const goal = hovered.current ? 1 : 0;
    if (hover.current === goal) return;
    const next = reducedMotion
      ? goal
      : damp(hover.current, goal, 16, Math.min(delta, 0.05));
    hover.current = Math.abs(next - goal) < 0.004 ? goal : next;
    if (lift && target.current) {
      target.current.scale.setScalar(1 + lift * hover.current);
    }
    if (hover.current !== goal) invalidate();
  });

  const handlers = useMemo<InteractiveHandlers>(
    () => ({
      onPointerOver(event) {
        if (disabled) return;
        event.stopPropagation();
        // Touch has no hover; a finger down must not leave a stuck highlight.
        if (event.pointerType === "mouse") setHovered(true);
      },
      onPointerOut() {
        setHovered(false);
      },
      onClick(event) {
        if (disabled) return;
        event.stopPropagation();
        // `delta` is the distance the pointer travelled since it went down.
        if (event.delta > DRAG_TOLERANCE_PX) return;
        activate.current();
        invalidate();
      },
    }),
    [disabled, invalidate, setHovered],
  );

  return { target, handlers, hover, hovered };
}
