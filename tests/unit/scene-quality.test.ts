import { describe, expect, it } from "vitest";
import {
  TIER_SETTINGS,
  createFrameMonitor,
  isSoftwareRenderer,
  isTier,
  pickTier,
  stepDown,
} from "@/components/three/scene/quality";

describe("scene quality tiers", () => {
  it("never treats unknown hardware as fast", () => {
    expect(pickTier({ coarsePointer: false })).toBe("medium");
    expect(pickTier({ coarsePointer: true })).toBe("low");
  });

  it("gives capable desktops the high tier and phones at most medium", () => {
    expect(pickTier({ coarsePointer: false, cores: 10, memoryGb: 16 })).toBe("high");
    expect(pickTier({ coarsePointer: false, cores: 8, memoryGb: 4 })).toBe("medium");
    expect(pickTier({ coarsePointer: true, cores: 8, memoryGb: 8 })).toBe("medium");
    expect(pickTier({ coarsePointer: true, cores: 4, memoryGb: 8 })).toBe("low");
  });

  it("drops to low for weak devices, data saver and software rendering", () => {
    expect(pickTier({ coarsePointer: false, cores: 2, memoryGb: 16 })).toBe("low");
    expect(pickTier({ coarsePointer: false, cores: 16, memoryGb: 2 })).toBe("low");
    expect(
      pickTier({ coarsePointer: false, cores: 16, memoryGb: 32, saveData: true }),
    ).toBe("low");
    expect(
      pickTier({
        coarsePointer: false,
        cores: 16,
        memoryGb: 32,
        softwareRenderer: true,
      }),
    ).toBe("low");
  });

  it("recognises CPU rasterisers", () => {
    expect(
      isSoftwareRenderer("ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device), SwiftShader)"),
    ).toBe(true);
    expect(isSoftwareRenderer("llvmpipe (LLVM 15.0.7, 256 bits)")).toBe(true);
    expect(isSoftwareRenderer("ANGLE (Apple, Apple M2, OpenGL 4.1)")).toBe(false);
    expect(isSoftwareRenderer(null)).toBe(false);
  });

  it("steps down one tier at a time and stops at low", () => {
    expect(stepDown("high")).toBe("medium");
    expect(stepDown("medium")).toBe("low");
    expect(stepDown("low")).toBe("low");
    expect(isTier("medium")).toBe(true);
    expect(isTier("ultra")).toBe(false);
    expect(isTier(undefined)).toBe(false);
  });

  it("orders the tiers by cost", () => {
    const { low, medium, high } = TIER_SETTINGS;
    expect(low.shadows).toBe(false);
    expect(medium.shadows).toBe(false);
    expect(high.shadows).toBe(true);
    expect(low.dpr[1]).toBeLessThanOrEqual(medium.dpr[1]);
    expect(medium.dpr[1]).toBeLessThanOrEqual(high.dpr[1]);
    expect(high.dpr[1]).toBeLessThanOrEqual(2);
    expect(low.detail).toBeLessThan(high.detail);
    expect(low.ambientMotion).toBe(false);
  });
});

describe("frame monitor", () => {
  const feed = (monitor: ReturnType<typeof createFrameMonitor>, fps: number, frames: number) => {
    let fired = false;
    for (let frame = 0; frame < frames; frame += 1) {
      fired = monitor.push(1 / fps) || fired;
    }
    return fired;
  };

  it("stays quiet at a healthy frame rate", () => {
    const monitor = createFrameMonitor({ windowFrames: 30 });
    expect(feed(monitor, 60, 600)).toBe(false);
  });

  it("asks for a step down after sustained slow frames", () => {
    const monitor = createFrameMonitor({ windowFrames: 30, slowFps: 30, strikes: 2 });
    // The first window is warm-up (shader compilation) and never counts.
    expect(feed(monitor, 15, 30)).toBe(false);
    expect(feed(monitor, 15, 90)).toBe(true);
  });

  it("ignores pauses and recovers after a good window", () => {
    const monitor = createFrameMonitor({ windowFrames: 30, slowFps: 30, strikes: 2 });
    expect(monitor.push(5)).toBe(false);
    expect(monitor.push(0)).toBe(false);
    feed(monitor, 60, 30);
    expect(feed(monitor, 15, 30)).toBe(false);
    expect(feed(monitor, 60, 30)).toBe(false);
    expect(feed(monitor, 15, 30)).toBe(false);
    monitor.reset();
    expect(feed(monitor, 15, 30)).toBe(false);
  });
});
