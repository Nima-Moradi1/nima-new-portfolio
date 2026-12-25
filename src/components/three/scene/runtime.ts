/**
 * The mutable, ref-based store shared by every scene module.
 *
 * Continuous values (typing state, clock, theme blend, pointer) live here and
 * never in React state, so nothing re-renders while the scene animates. The
 * driver steps this object once per frame before any other `useFrame`
 * callback runs; scene modules only read it. Every write goes through one of
 * the functions at the bottom of this file.
 */

import {
  createPaletteMix,
  easeTheme,
  mixPalette,
  stepThemeProgress,
  themeDarkness,
  type PaletteMix,
  type ThemeName,
} from "./palette";
import {
  createTypingState,
  nextSnippetTime,
  openingTime,
  sampleTyping,
  settledTime,
} from "./typing-sample";
import {
  buildTypingScript,
  type TypingScript,
  type TypingState,
} from "./typing-script";

/** Stop animating after this long without any input on the page. */
export const IDLE_AFTER_MS = 20_000;
/** Longest step the clock may take in one frame, in seconds. */
const MAX_FRAME_SECONDS = 0.1;

export type PointerState = {
  /** Pointer position over the panel in normalised device coordinates. */
  x: number;
  y: number;
  /** True while a fine pointer is over the panel. */
  inside: boolean;
};

export type StudioRuntime = {
  readonly script: TypingScript;
  /** Sampled once per frame by the driver; read it in `useFrame`. */
  readonly typing: TypingState;
  /** The typing clock in seconds. `held` freezes it (development handle). */
  readonly clock: { time: number; held: boolean };
  /** True while the ticker advances time and requests the next frame. */
  running: boolean;
  /** Seconds the clock advanced this frame; 0 while paused. */
  delta: number;
  /** Ambient animation time in seconds; only advances while running. */
  elapsed: number;
  /** Rendered frames since mount. */
  frame: number;
  /** Linear theme tween progress and its eased value: 0 light, 1 dark. */
  themeProgress: number;
  darkness: number;
  /** The blended palette; `paletteVersion` changes whenever it is remixed. */
  readonly palette: PaletteMix;
  paletteVersion: number;
  readonly pointer: PointerState;
  /** `performance.now()` of the last user input anywhere on the page. */
  lastActivity: number;
  /** Asynchronous loads (images, fonts) the first frame still waits for. */
  pendingLoads: number;
};

let sharedScript: TypingScript | undefined;

/** The timeline is deterministic, so one instance serves every mount. */
export function getTypingScript(): TypingScript {
  sharedScript ??= buildTypingScript();
  return sharedScript;
}

export function createRuntime(
  theme: ThemeName,
  reducedMotion: boolean,
): StudioRuntime {
  const script = getTypingScript();
  // Reduced motion shows finished code and a resting pose, and never moves.
  const time = reducedMotion ? settledTime(script) : openingTime(script);
  const typing = sampleTyping(script, time, createTypingState());
  const darkness = themeDarkness(theme);
  return {
    script,
    typing,
    clock: { time, held: false },
    running: false,
    delta: 0,
    elapsed: 0,
    frame: 0,
    themeProgress: darkness,
    darkness,
    palette: createPaletteMix(theme),
    paletteVersion: 1,
    pointer: { x: 0, y: 0, inside: false },
    lastActivity: typeof performance === "undefined" ? 0 : performance.now(),
    pendingLoads: 0,
  };
}

/* ------------------------------------------------------------------ */
/* Writes                                                             */
/* ------------------------------------------------------------------ */

export type FrameInput = {
  /** Seconds since the previous rendered frame, as reported by the loop. */
  frameDelta: number;
  /** `performance.now()` of this frame. */
  now: number;
  /** The panel is on screen. */
  active: boolean;
  /** The tab is visible. */
  visible: boolean;
  reducedMotion: boolean;
  /** Target theme: the lamp is on in the dark theme. */
  lampOn: boolean;
};

export type FrameOutput = {
  /** The typing clock advanced; keep the loop going. */
  running: boolean;
  /** The theme tween is still moving; keep the loop going. */
  tweening: boolean;
};

const frameOutput: FrameOutput = { running: false, tweening: false };

/**
 * Advance the store by one frame: the typing clock (only while the scene is
 * visible, awake and allowed to move), the sampled typing state and the
 * theme tween. Returns a shared object; read it before the next call.
 */
export function stepRuntime(runtime: StudioRuntime, input: FrameInput): FrameOutput {
  const awake = input.now - runtime.lastActivity < IDLE_AFTER_MS;
  const running =
    input.active &&
    input.visible &&
    awake &&
    !input.reducedMotion &&
    !runtime.clock.held;
  // The first frame after a pause carries the whole pause as its delta.
  const delta =
    running && runtime.running
      ? Math.min(Math.max(input.frameDelta, 0), MAX_FRAME_SECONDS)
      : 0;

  runtime.running = running;
  runtime.delta = delta;
  runtime.elapsed += delta;
  runtime.clock.time += delta;
  runtime.frame += 1;
  sampleTyping(runtime.script, runtime.clock.time, runtime.typing);

  const target = input.lampOn ? 1 : 0;
  if (runtime.themeProgress !== target) {
    runtime.themeProgress = input.reducedMotion
      ? target
      : stepThemeProgress(
          runtime.themeProgress,
          target,
          Math.min(Math.max(input.frameDelta, 0), 0.05) * 1000,
        );
    runtime.darkness = easeTheme(runtime.themeProgress);
    mixPalette(runtime.palette, runtime.darkness);
    runtime.paletteVersion += 1;
  }

  frameOutput.running = running;
  frameOutput.tweening = runtime.themeProgress !== target;
  return frameOutput;
}

/** Any input on the page wakes the ticker for another IDLE_AFTER_MS. */
export function noteActivity(runtime: StudioRuntime, now: number): void {
  runtime.lastActivity = now;
}

export function setPointer(
  runtime: StudioRuntime,
  x: number,
  y: number,
  inside: boolean,
): void {
  runtime.pointer.x = x;
  runtime.pointer.y = y;
  runtime.pointer.inside = inside;
}

/** Jump the typing clock to the start of the next snippet. */
export function skipSnippet(runtime: StudioRuntime): void {
  runtime.clock.time = nextSnippetTime(runtime.script, runtime.clock.time);
}

/** Set the typing clock (development handle and tests). */
export function setClock(runtime: StudioRuntime, seconds: number): void {
  runtime.clock.time = Math.max(0, seconds);
}

/** Freeze or release the typing clock (development handle and tests). */
export function holdClock(runtime: StudioRuntime, held: boolean): void {
  runtime.clock.held = held;
}

/**
 * Count one asynchronous load the ready signal must wait for. Returns the
 * function that ends it; calling it more than once is harmless.
 */
export function holdReady(runtime: StudioRuntime): () => void {
  let open = true;
  runtime.pendingLoads += 1;
  return () => {
    if (!open) return;
    open = false;
    runtime.pendingLoads -= 1;
  };
}
