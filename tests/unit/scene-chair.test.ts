import { describe, expect, it } from "vitest";
import type { BufferGeometry } from "three";
import { buildChair } from "@/components/three/scene/chair-geometry";
import { buildPad, padSamples } from "@/components/three/scene/chair-pad";
import { PROPS, SEAT } from "@/components/three/scene/layout";

function bounds(geometry: BufferGeometry) {
  geometry.computeBoundingBox();
  return geometry.boundingBox!;
}

function isFinite(geometry: BufferGeometry) {
  const positions = geometry.getAttribute("position").array;
  for (let i = 0; i < positions.length; i++) {
    if (!Number.isFinite(positions[i]!)) return false;
  }
  return positions.length > 0;
}

/** Highest point of a geometry inside a footprint around the origin. */
function topWithin(geometry: BufferGeometry, halfX: number, halfZ: number) {
  const positions = geometry.getAttribute("position");
  let top = -Infinity;
  for (let i = 0; i < positions.count; i++) {
    if (
      Math.abs(positions.getX(i)) <= halfX &&
      Math.abs(positions.getZ(i)) <= halfZ
    ) {
      top = Math.max(top, positions.getY(i));
    }
  }
  return top;
}

describe("chair pads", () => {
  it("samples densely at the rim and stays sorted inside 0..1", () => {
    const samples = padSamples(8, [0.5]);
    expect(samples[0]).toBe(0);
    expect(samples[samples.length - 1]).toBe(1);
    for (let i = 1; i < samples.length; i++) {
      expect(samples[i]!).toBeGreaterThan(samples[i - 1]!);
    }
    expect(samples[1]! - samples[0]!).toBeLessThan(0.01);
  });

  it("builds a closed cushion that is thickest in the middle", () => {
    const pad = buildPad({
      width: 0.4,
      length: 0.5,
      thickness: 0.06,
      corner: 0.08,
      frontShare: 0.6,
      columns: 8,
      rows: 8,
    });
    const box = bounds(pad);
    expect(box.max.x - box.min.x).toBeCloseTo(0.4, 2);
    expect(box.max.y - box.min.y).toBeCloseTo(0.5, 2);
    expect(box.max.z).toBeCloseTo(0.036, 3);
    expect(box.min.z).toBeCloseTo(-0.024, 3);
    pad.dispose();
  });
});

describe("chair geometry", () => {
  const chair = buildChair(0.5);
  const ground = PROPS.rug[1] * 2;

  it("builds four finite meshes, one per material", () => {
    for (const part of [chair.fabric, chair.plastic, chair.metal, chair.rubber]) {
      expect(isFinite(part)).toBe(true);
    }
  });

  it("puts the top of the seat cushion at the seat height", () => {
    expect(topWithin(chair.fabric, 0.12, 0.12)).toBeCloseTo(SEAT.height, 2);
  });

  it("has a back with a headrest well above the seat", () => {
    const fabric = bounds(chair.fabric);
    expect(fabric.max.y).toBeGreaterThan(SEAT.height + 0.8);
    expect(fabric.max.y).toBeLessThan(SEAT.height + 0.95);
    // The back is behind the sitter (+Z), the seat reaches forward (-Z).
    expect(fabric.max.z).toBeGreaterThan(0.25);
    expect(fabric.min.z).toBeLessThan(-0.2);
  });

  it("carries armrests on both sides, below desk height", () => {
    const rubber = bounds(chair.rubber);
    expect(rubber.max.x).toBeGreaterThan(0.3);
    expect(rubber.min.x).toBeLessThan(-0.3);
    expect(rubber.max.y).toBeGreaterThan(SEAT.height + 0.18);
    expect(rubber.max.y).toBeLessThan(0.71);
  });

  it("stands on five casters that touch the rug", () => {
    expect(bounds(chair.rubber).min.y).toBeCloseTo(ground, 3);
    const plastic = bounds(chair.plastic);
    // A five-star base about 60 cm across.
    expect(plastic.max.x - plastic.min.x).toBeGreaterThan(0.56);
    expect(plastic.max.z - plastic.min.z).toBeGreaterThan(0.56);
    expect(plastic.min.y).toBeGreaterThan(ground);
  });

  it("shows a metal gas lift between the base and the seat", () => {
    const metal = bounds(chair.metal);
    expect(metal.max.y).toBeGreaterThan(0.3);
    expect(metal.max.y).toBeLessThan(SEAT.height);
  });
});
