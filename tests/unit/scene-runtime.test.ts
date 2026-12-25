import { describe, expect, it } from "vitest";
import { createTwoBoneResult, solveTwoBone } from "@/components/three/scene/ik";
import {
  clamp,
  clamp01,
  createRandom,
  damp,
  lerp,
  smoothstep,
  wrap,
} from "@/components/three/scene/math";
import { PALETTES, THEME_TWEEN_MS } from "@/components/three/scene/palette";
import {
  IDLE_AFTER_MS,
  createRuntime,
  holdClock,
  holdReady,
  noteActivity,
  setClock,
  setPointer,
  skipSnippet,
  stepRuntime,
  type FrameInput,
} from "@/components/three/scene/runtime";

const frame = (overrides: Partial<FrameInput> = {}): FrameInput => ({
  frameDelta: 1 / 60,
  now: 0,
  active: true,
  visible: true,
  reducedMotion: false,
  lampOn: true,
  ...overrides,
});

function awake(theme: "light" | "dark" = "dark", reducedMotion = false) {
  const runtime = createRuntime(theme, reducedMotion);
  noteActivity(runtime, 0);
  return runtime;
}

describe("studio runtime", () => {
  it("starts mid-snippet, or on finished code under reduced motion", () => {
    const live = createRuntime("dark", false);
    expect(live.typing.phase).toBe("typing");
    expect(live.typing.charCount).toBeGreaterThan(0);
    const still = createRuntime("dark", true);
    expect(still.typing.phase).toBe("hold");
    expect(still.typing.resting).toBe(true);
  });

  it("does not jump on the first frame or after a pause", () => {
    const runtime = awake();
    const start = runtime.clock.time;
    expect(stepRuntime(runtime, frame({ frameDelta: 3 })).running).toBe(true);
    expect(runtime.clock.time).toBe(start);
    stepRuntime(runtime, frame());
    expect(runtime.clock.time).toBeCloseTo(start + 1 / 60, 9);
    // A stalled frame is capped so the hands never teleport.
    stepRuntime(runtime, frame({ frameDelta: 2 }));
    expect(runtime.delta).toBeLessThanOrEqual(0.1);
  });

  it("pauses offscreen, in a hidden tab and under reduced motion", () => {
    for (const paused of [
      { active: false },
      { visible: false },
      { reducedMotion: true },
    ]) {
      const runtime = awake();
      stepRuntime(runtime, frame());
      const time = runtime.clock.time;
      const output = stepRuntime(runtime, frame(paused));
      expect(output.running).toBe(false);
      expect(runtime.delta).toBe(0);
      expect(runtime.clock.time).toBe(time);
    }
  });

  it("goes to sleep after 20 s without input and wakes on activity", () => {
    expect(IDLE_AFTER_MS).toBe(20_000);
    const runtime = awake();
    expect(stepRuntime(runtime, frame({ now: IDLE_AFTER_MS - 1 })).running).toBe(true);
    expect(stepRuntime(runtime, frame({ now: IDLE_AFTER_MS + 1 })).running).toBe(false);
    noteActivity(runtime, IDLE_AFTER_MS + 2);
    expect(stepRuntime(runtime, frame({ now: IDLE_AFTER_MS + 3 })).running).toBe(true);
  });

  it("samples the typing state once per step", () => {
    const runtime = awake();
    stepRuntime(runtime, frame());
    const frames = runtime.frame;
    for (let i = 0; i < 240; i += 1) stepRuntime(runtime, frame());
    expect(runtime.frame).toBe(frames + 240);
    expect(runtime.typing.time).toBe(runtime.clock.time);
    expect(runtime.elapsed).toBeCloseTo(240 / 60, 6);
  });

  it("tweens the theme in about 400 ms and bumps the palette version", () => {
    const runtime = awake("dark");
    const version = runtime.paletteVersion;
    let frames = 0;
    let output = stepRuntime(runtime, frame({ lampOn: false }));
    frames += 1;
    expect(output.tweening).toBe(true);
    expect(runtime.paletteVersion).toBe(version + 1);
    expect(runtime.darkness).toBeLessThan(1);
    while (output.tweening && frames < 200) {
      output = stepRuntime(runtime, frame({ lampOn: false }));
      frames += 1;
    }
    const elapsed = (frames * 1000) / 60;
    expect(elapsed).toBeGreaterThanOrEqual(THEME_TWEEN_MS - 1);
    expect(elapsed).toBeLessThanOrEqual(THEME_TWEEN_MS + 34);
    expect(runtime.darkness).toBe(0);
    expect(runtime.palette.scalars.lampLevel).toBe(PALETTES.light.scalars.lampLevel);
    // Settled: no more palette work.
    const settled = runtime.paletteVersion;
    stepRuntime(runtime, frame({ lampOn: false }));
    expect(runtime.paletteVersion).toBe(settled);
  });

  it("switches theme instantly under reduced motion", () => {
    const runtime = awake("light", true);
    const output = stepRuntime(runtime, frame({ reducedMotion: true, lampOn: true }));
    expect(output.tweening).toBe(false);
    expect(runtime.darkness).toBe(1);
  });

  it("supports the development clock controls", () => {
    const runtime = awake();
    stepRuntime(runtime, frame());
    holdClock(runtime, true);
    expect(stepRuntime(runtime, frame()).running).toBe(false);
    setClock(runtime, -5);
    expect(runtime.clock.time).toBe(0);
    setClock(runtime, 2);
    const snippet = runtime.typing.snippetIndex;
    skipSnippet(runtime);
    stepRuntime(runtime, frame());
    expect(runtime.typing.snippetIndex).toBe((snippet + 1) % runtime.script.tracks.length);
    setPointer(runtime, 0.25, -0.5, true);
    expect(runtime.pointer).toEqual({ x: 0.25, y: -0.5, inside: true });
  });

  it("counts pending loads and releases each one once", () => {
    const runtime = awake();
    const first = holdReady(runtime);
    const second = holdReady(runtime);
    expect(runtime.pendingLoads).toBe(2);
    first();
    first();
    expect(runtime.pendingLoads).toBe(1);
    second();
    expect(runtime.pendingLoads).toBe(0);
  });
});

describe("scene math", () => {
  it("clamps, interpolates and wraps", () => {
    expect(clamp(5, 0, 2)).toBe(2);
    expect(clamp01(-1)).toBe(0);
    expect(lerp(2, 4, 0.25)).toBe(2.5);
    expect(smoothstep(0, 1, 0.5)).toBe(0.5);
    expect(smoothstep(0, 1, 2)).toBe(1);
    expect(wrap(-1, 4)).toBe(3);
    expect(wrap(9, 4)).toBe(1);
  });

  it("damps towards a goal independently of the frame rate", () => {
    let coarse = 0;
    let fine = 0;
    for (let i = 0; i < 30; i += 1) coarse = damp(coarse, 1, 8, 1 / 30);
    for (let i = 0; i < 120; i += 1) fine = damp(fine, 1, 8, 1 / 120);
    expect(coarse).toBeCloseTo(fine, 5);
    expect(coarse).toBeGreaterThan(0.99);
  });

  it("produces a repeatable pseudo-random sequence in [0, 1)", () => {
    const a = createRandom(7);
    const b = createRandom(7);
    for (let i = 0; i < 50; i += 1) {
      const value = a();
      expect(value).toBe(b());
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
    expect(createRandom(8)()).not.toBe(createRandom(7)());
  });
});

describe("two-bone IK", () => {
  const distance = (a: readonly number[], b: readonly number[]) =>
    Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!);

  it("keeps both bone lengths and reaches the target", () => {
    const shoulder = [0, 1, 0] as const;
    const target = [0.1, 0.75, -0.35] as const;
    const out = solveTwoBone(shoulder, target, 0.3, 0.26, [0.4, -1, 0.2], createTwoBoneResult());
    expect(out.clamped).toBe(false);
    expect(distance(shoulder, out.elbow)).toBeCloseTo(0.3, 6);
    expect(distance(out.elbow, out.wrist)).toBeCloseTo(0.26, 6);
    expect(distance(out.wrist, target)).toBeLessThan(1e-6);
  });

  it("bends the elbow towards the pole", () => {
    const shoulder = [0, 1, 0] as const;
    const target = [0, 0.8, -0.4] as const;
    const down = solveTwoBone(shoulder, target, 0.3, 0.26, [0, -1, 0], createTwoBoneResult());
    const out = solveTwoBone(shoulder, target, 0.3, 0.26, [1, 0, 0], createTwoBoneResult());
    expect(down.elbow[1]).toBeLessThan(0.9);
    expect(out.elbow[0]).toBeGreaterThan(0.05);
  });

  it("clamps targets that are out of reach without producing NaN", () => {
    const result = createTwoBoneResult();
    solveTwoBone([0, 1, 0], [0, 1, -5], 0.3, 0.26, [0, -1, 0], result);
    expect(result.clamped).toBe(true);
    expect(distance([0, 1, 0], result.wrist)).toBeLessThanOrEqual(0.56);
    solveTwoBone([0, 1, 0], [0, 1, 0], 0.3, 0.26, [0, -1, 0], result);
    expect([...result.elbow, ...result.wrist].every(Number.isFinite)).toBe(true);
  });
});
