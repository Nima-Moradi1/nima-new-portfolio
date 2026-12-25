/**
 * Quality tiers for the hero studio.
 *
 * The tier is picked once from cheap device signals before the canvas is
 * created, and can only step down afterwards (drei's PerformanceMonitor calls
 * `stepDown` when the frame rate stays low). Everything that costs GPU time
 * reads its budget from `TIER_SETTINGS`, so there is one place to tune.
 */

export type Tier = "low" | "medium" | "high";

export type DeviceSignals = {
  /** `(pointer: coarse)`: phones and tablets. */
  coarsePointer: boolean;
  /** `navigator.hardwareConcurrency`, when the browser reports it. */
  cores?: number;
  /** `navigator.deviceMemory` in GB (Chromium only). */
  memoryGb?: number;
  /** The visitor asked for reduced data usage. */
  saveData?: boolean;
  /** WebGL is running on a CPU rasteriser (SwiftShader, llvmpipe). */
  softwareRenderer?: boolean;
};

export type TierSettings = {
  /** Clamp for the device pixel ratio: [min, max]. */
  dpr: readonly [number, number];
  antialias: boolean;
  /** Real-time shadow maps. Only the high tier pays for them. */
  shadows: boolean;
  shadowMapSize: number;
  /** One-off blurred contact shadows under the furniture. */
  contactShadows: boolean;
  contactShadowResolution: number;
  /** Cube size of the procedural environment map. */
  environmentResolution: number;
  powerPreference: "default" | "high-performance";
  /** 0..1 multiplier for curve and sphere segment counts. */
  detail: number;
  /** Pointer parallax and other purely decorative motion. */
  ambientMotion: boolean;
};

export const TIER_SETTINGS: Readonly<Record<Tier, TierSettings>> = {
  low: {
    dpr: [1, 1.25],
    antialias: true,
    shadows: false,
    shadowMapSize: 0,
    contactShadows: true,
    contactShadowResolution: 256,
    environmentResolution: 64,
    powerPreference: "default",
    detail: 0.5,
    ambientMotion: false,
  },
  medium: {
    dpr: [1, 1.5],
    antialias: true,
    shadows: false,
    shadowMapSize: 0,
    contactShadows: true,
    contactShadowResolution: 512,
    environmentResolution: 128,
    powerPreference: "default",
    detail: 0.75,
    ambientMotion: true,
  },
  high: {
    dpr: [1, 2],
    antialias: true,
    shadows: true,
    shadowMapSize: 2048,
    contactShadows: true,
    contactShadowResolution: 512,
    environmentResolution: 256,
    powerPreference: "high-performance",
    detail: 1,
    ambientMotion: true,
  },
};

const ORDER: readonly Tier[] = ["low", "medium", "high"];

/** Pick the starting tier. Unknown signals count as average, never as fast. */
export function pickTier(signals: DeviceSignals): Tier {
  const cores = signals.cores ?? 4;
  // Safari and Firefox do not report memory; assume a typical 8 GB machine.
  const memoryGb = signals.memoryGb ?? 8;

  if (signals.softwareRenderer || signals.saveData) return "low";
  if (cores <= 2 || memoryGb <= 2) return "low";
  if (signals.coarsePointer) {
    return cores <= 4 || memoryGb <= 4 ? "low" : "medium";
  }
  if (cores >= 8 && memoryGb >= 8) return "high";
  return "medium";
}

/** One tier lower; "low" stays "low". */
export function stepDown(tier: Tier): Tier {
  return ORDER[Math.max(0, ORDER.indexOf(tier) - 1)]!;
}

export function isTier(value: unknown): value is Tier {
  return typeof value === "string" && (ORDER as readonly string[]).includes(value);
}

type NavigatorSignals = Navigator & {
  deviceMemory?: number;
  connection?: { saveData?: boolean };
};

/**
 * Read the signals from the browser. Kept apart from `pickTier` so the
 * decision itself stays pure and unit-testable.
 */
export function readDeviceSignals(
  win: Window & typeof globalThis = window,
  softwareRenderer = false,
): DeviceSignals {
  const nav = win.navigator as NavigatorSignals;
  return {
    coarsePointer: win.matchMedia?.("(pointer: coarse)").matches ?? false,
    cores: nav.hardwareConcurrency || undefined,
    memoryGb: nav.deviceMemory || undefined,
    saveData: nav.connection?.saveData ?? false,
    softwareRenderer,
  };
}

/** True for CPU rasterisers, judged from the unmasked renderer string. */
export function isSoftwareRenderer(renderer: string | null | undefined) {
  return /swiftshader|llvmpipe|software|basic render/i.test(renderer ?? "");
}

export type FrameMonitor = {
  /**
   * Feed the duration of one continuously rendered frame. Returns true when
   * the frame rate has stayed low long enough that the tier should step down.
   */
  push(deltaSeconds: number): boolean;
  reset(): void;
};

/**
 * A step-down detector that is safe with `frameloop="demand"`: it only sees
 * frames from the running ticker, ignores the gap after a pause, and skips
 * the first window while shaders compile. (drei's PerformanceMonitor assumes
 * a continuous loop and reads every idle gap as a very low frame rate.)
 */
export function createFrameMonitor({
  windowFrames = 90,
  slowFps = 30,
  strikes = 2,
}: { windowFrames?: number; slowFps?: number; strikes?: number } = {}): FrameMonitor {
  let frames = 0;
  let seconds = 0;
  let slowWindows = 0;
  let warmedUp = false;
  const reset = () => {
    frames = 0;
    seconds = 0;
    slowWindows = 0;
    warmedUp = false;
  };
  return {
    reset,
    push(deltaSeconds) {
      // A long delta is a pause (hidden tab, idle stop), not a slow frame.
      if (deltaSeconds <= 0 || deltaSeconds > 0.25) return false;
      frames += 1;
      seconds += deltaSeconds;
      if (frames < windowFrames) return false;
      const fps = frames / seconds;
      frames = 0;
      seconds = 0;
      if (!warmedUp) {
        warmedUp = true;
        return false;
      }
      slowWindows = fps < slowFps ? slowWindows + 1 : 0;
      if (slowWindows < strikes) return false;
      slowWindows = 0;
      return true;
    },
  };
}
