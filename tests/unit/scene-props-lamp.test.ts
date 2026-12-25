import { describe, expect, it } from "vitest";
import { DESK, LAMP } from "@/components/three/scene/layout";
import {
  AIM,
  BASE_JOINT,
  BULB,
  BULB_DISTANCE,
  BULB_RADIUS,
  HINGE_AXIS,
  HOVER_GLOW,
  SPOT_ANGLE,
  beamLevel,
  filament,
  glowLevel,
  spotLevel,
} from "@/components/three/scene/props/lamp-light";
import { ANCHORS } from "@/components/three/scene/views";

const dot = (a: readonly number[], b: readonly number[]) =>
  a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!;
const minus = (a: readonly number[], b: readonly number[]) => [
  a[0]! - b[0]!,
  a[1]! - b[1]!,
  a[2]! - b[2]!,
];

describe("desk lamp numbers", () => {
  it("aims the head down at the desk with a unit vector", () => {
    expect(Math.hypot(...AIM)).toBeCloseTo(1, 6);
    expect(AIM[1]).toBeLessThan(-0.5);
    expect(LAMP.aim[1]).toBeCloseTo(DESK.surfaceY, 6);
  });

  it("turns both hinges about the normal of the plane of the arms", () => {
    expect(Math.hypot(...HINGE_AXIS)).toBeCloseTo(1, 6);
    expect(dot(HINGE_AXIS, minus(LAMP.elbow, BASE_JOINT))).toBeCloseTo(0, 6);
    expect(dot(HINGE_AXIS, minus(LAMP.headPivot, LAMP.elbow))).toBeCloseTo(0, 6);
  });

  it("keeps the bulb inside the shade, on the line to the aim point", () => {
    const fromPivot = minus(BULB, LAMP.headPivot);
    expect(Math.hypot(...fromPivot)).toBeCloseTo(BULB_DISTANCE, 6);
    expect(dot(fromPivot, AIM)).toBeCloseTo(BULB_DISTANCE, 6);
    expect(BULB_DISTANCE + BULB_RADIUS).toBeLessThan(LAMP.shadeLength);
    expect(BULB_RADIUS).toBeLessThan(LAMP.shadeRadius);
  });

  it("lights the desk without the shade cutting into the cone", () => {
    // Seen from the bulb, the rim of the shade must lie outside the spot.
    const rimAngle = Math.atan2(LAMP.shadeRadius, LAMP.shadeLength - BULB_DISTANCE);
    expect(rimAngle).toBeGreaterThan(SPOT_ANGLE);
  });

  it("puts the click anchor inside the shade", () => {
    const fromPivot = minus(ANCHORS.lamp, LAMP.headPivot);
    const alongAxis = dot(fromPivot, AIM);
    const offAxis = Math.sqrt(dot(fromPivot, fromPivot) - alongAxis * alongAxis);
    expect(alongAxis).toBeGreaterThan(0);
    expect(alongAxis).toBeLessThan(LAMP.shadeLength);
    expect(offAxis).toBeLessThan(LAMP.shadeRadius);
  });
});

describe("desk lamp switch curves", () => {
  const curves = { filament, spotLevel, beamLevel };

  it.each(Object.entries(curves))("%s runs from 0 to 1 without overshoot", (_, curve) => {
    expect(curve(0)).toBe(0);
    expect(curve(1)).toBe(1);
    expect(curve(-1)).toBe(0);
    expect(curve(2)).toBe(1);
    let previous = 0;
    for (let step = 0; step <= 50; step++) {
      const value = curve(step / 50);
      expect(value).toBeGreaterThanOrEqual(previous);
      expect(value).toBeLessThanOrEqual(1);
      previous = value;
    }
  });

  it("warms the filament before the pool and the beam appear", () => {
    expect(filament(0.3)).toBeGreaterThan(spotLevel(0.3));
    expect(spotLevel(0.5)).toBeGreaterThan(beamLevel(0.5));
  });

  it("lets a hovered lamp that is off glow a little, and no more", () => {
    expect(glowLevel(0, 0)).toBe(0);
    expect(glowLevel(0, 1)).toBeCloseTo(HOVER_GLOW, 6);
    expect(glowLevel(1, 1)).toBe(1);
    expect(glowLevel(1, 0)).toBe(1);
  });
});
