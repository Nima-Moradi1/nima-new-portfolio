import { describe, expect, it } from "vitest";
import type { BufferGeometry } from "three";
import { buildCharacter } from "@/components/three/scene/character/build";
import { createCurve } from "@/components/three/scene/character/curve";
import {
  EYE,
  MOUTH,
  NOSE,
  faceDepth,
  lipTone,
  lowerEdge,
  upperEdge,
} from "@/components/three/scene/character/head-features";
import {
  beardAt,
  browCover,
  createHairSample,
  hairAt,
  hairline,
  sideAngle,
} from "@/components/three/scene/character/head-hair";
import {
  createSection,
  rowOf,
  sectionAt,
} from "@/components/three/scene/character/head-profile";
import { skinPoint } from "@/components/three/scene/character/head-features";
import {
  EYE_LIMIT,
  EYE_REST,
  blinkAt,
  createMotionState,
  glanceAt,
  stepMotion,
  viewerAngles,
  type MotionFrame,
} from "@/components/three/scene/character/motion";
import { PRINT, printInk } from "@/components/three/scene/character/torso";
import { CHARACTER, PROPS } from "@/components/three/scene/layout";
import { CAMERA } from "@/components/three/scene/views";

const frame = (overrides: Partial<MotionFrame> = {}): MotionFrame => ({
  elapsed: 0,
  delta: 1 / 60,
  fixingTypo: false,
  resting: false,
  viewerYaw: 0.6,
  viewerPitch: 0.3,
  pointerX: 0,
  pointerY: 0,
  pointerInside: false,
  still: false,
  ...overrides,
});

function bounds(geometry: BufferGeometry) {
  geometry.computeBoundingBox();
  return geometry.boundingBox!;
}

function isSound(geometry: BufferGeometry) {
  const positions = geometry.getAttribute("position");
  for (let i = 0; i < positions.array.length; i++) {
    if (!Number.isFinite(positions.array[i]!)) return false;
  }
  const index = geometry.getIndex();
  if (!index || index.count === 0 || index.count % 3 !== 0) return false;
  for (let i = 0; i < index.count; i++) {
    if (index.getX(i) >= positions.count) return false;
  }
  return true;
}

describe("character curves", () => {
  it("passes through its knots and never overshoots them", () => {
    const xs = [0, 1, 2, 3, 4];
    const ys = [0, 0.2, 0.9, 1, 1];
    const curve = createCurve(xs, ys);
    xs.forEach((x, index) => expect(curve(x)).toBeCloseTo(ys[index]!, 9));
    let previous = curve(0);
    for (let x = 0.01; x <= 4; x += 0.01) {
      const value = curve(x);
      expect(value).toBeGreaterThanOrEqual(previous - 1e-9);
      expect(value).toBeLessThanOrEqual(1 + 1e-9);
      previous = value;
    }
  });
});

describe("head form", () => {
  it("has a jaw narrower than the cranium and a chin narrower still", () => {
    const section = createSection();
    const cranium = sectionAt(rowOf(0.03), section).halfWidth;
    const jaw = sectionAt(rowOf(-0.09), section).halfWidth;
    const chin = sectionAt(rowOf(-0.11), section).halfWidth;
    expect(jaw).toBeLessThan(cranium);
    expect(chin).toBeLessThan(jaw);
    expect(sectionAt(rowOf(-0.05), section).y).toBeCloseTo(-0.05, 4);
  });

  it("gives the nose a bridge and a tip that stand out of the face", () => {
    const tip = faceDepth(0, NOSE.tip) - faceDepth(0.03, NOSE.tip);
    const bridge = faceDepth(0, -0.02) - faceDepth(0.02, -0.02);
    expect(tip).toBeGreaterThan(0.015);
    expect(bridge).toBeGreaterThan(0.003);
    expect(tip).toBeGreaterThan(bridge);
  });

  it("opens the lids as an almond that closes at both corners", () => {
    expect(upperEdge(0)).toBeGreaterThan(0.2);
    expect(lowerEdge(0)).toBeLessThan(-0.15);
    for (const corner of [-(EYE.halfAngle + 0.11), EYE.halfAngle + 0.11]) {
      expect(upperEdge(corner) - lowerEdge(corner)).toBeCloseTo(0, 6);
    }
    for (let azimuth = -1.4; azimuth <= 1.4; azimuth += 0.05) {
      expect(upperEdge(azimuth)).toBeGreaterThanOrEqual(lowerEdge(azimuth) - 1e-9);
    }
  });

  it("paints lips on the mouth only", () => {
    expect(lipTone(0, MOUTH.y - 0.004)).toBeGreaterThan(0.8);
    expect(lipTone(0, MOUTH.y + 0.003)).toBeGreaterThan(0.8);
    expect(lipTone(0, -0.1)).toBe(0);
    expect(lipTone(0.04, MOUTH.y)).toBe(0);
  });
});

describe("hair, beard and brows", () => {
  it("leaves no bald spot anywhere above the hairline", () => {
    const sample = createHairSample();
    const point = { x: 0, y: 0, f: 0 };
    for (let row = 0; row <= 60; row++) {
      for (let column = 0; column < 48; column++) {
        skinPoint(row / 100, (column / 48) * Math.PI * 2, point);
        const margin = point.y - hairline(sideAngle(point.x, point.f));
        if (margin < 0.016) continue;
        hairAt(point.x, point.y, point.f, sample);
        expect(sample.length).toBeGreaterThan(0.001);
        expect(sample.density).toBeGreaterThan(0.25);
      }
    }
  });

  it("recedes at the corners and is longest on the swept-back top", () => {
    expect(hairline(0.6)).toBeGreaterThan(hairline(0) + 0.01);
    const sample = createHairSample();
    const top = hairAt(0, 0.1, 0.03, sample).length;
    const side = hairAt(0.078, 0.01, -0.01, sample).length;
    expect(top).toBeGreaterThan(0.012);
    expect(side).toBeGreaterThan(0);
    expect(side).toBeLessThan(top / 2);
  });

  it("joins the moustache to the beard and keeps the lips and cheeks clear", () => {
    const sample = createHairSample();
    const hasBeard = (x: number, y: number) =>
      beardAt(x, y, faceDepth(x, y), sample).length > 0;
    expect(hasBeard(0, -0.06)).toBe(true); // moustache
    expect(hasBeard(0.03, -0.075)).toBe(true); // beside the mouth
    expect(hasBeard(0, -0.105)).toBe(true); // chin
    expect(hasBeard(0.045, -0.09)).toBe(true); // jaw
    expect(hasBeard(0, MOUTH.y - 0.003)).toBe(false); // lower lip
    expect(hasBeard(0.04, -0.02)).toBe(false); // cheek
    expect(hasBeard(0, 0.03)).toBe(false); // forehead
  });

  it("draws two separate, strong eyebrows above the eyes", () => {
    expect(browCover(0.03, 0.008)).toBeGreaterThan(0.8);
    expect(browCover(-0.03, 0.008)).toBeGreaterThan(0.8);
    expect(browCover(0, 0.008)).toBe(0);
    expect(browCover(0.03, EYE.y)).toBe(0);
  });
});

describe("character motion", () => {
  it("holds the rest pose under reduced motion", () => {
    const state = createMotionState();
    stepMotion(state, frame({ elapsed: 7.2, fixingTypo: true }));
    const pose = stepMotion(state, frame({ elapsed: 7.3, still: true }));
    expect(pose).toEqual({
      yaw: 0,
      pitch: 0,
      roll: 0,
      eyeYaw: EYE_REST.yaw,
      eyePitch: EYE_REST.pitch,
      blink: 0,
      breath: 0,
    });
  });

  it("is a pure function of time while the scene is paused", () => {
    const state = createMotionState();
    for (let i = 0; i < 90; i++) stepMotion(state, frame({ elapsed: 3 + i / 60 }));
    const before = { ...stepMotion(state, frame({ elapsed: 4.5, delta: 0 })) };
    const after = stepMotion(state, frame({ elapsed: 4.5, delta: 0 }));
    expect(after).toEqual(before);
  });

  it("blinks once per slot, quickly, and never right after opening", () => {
    for (let time = 0; time < 1.2; time += 0.01) expect(blinkAt(time)).toBe(0);
    for (let slot = 0; slot < 12; slot++) {
      let peak = 0;
      let closed = 0;
      for (let step = 0; step < 3900; step++) {
        const value = blinkAt(slot * 3.9 + step / 1000);
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(1);
        peak = Math.max(peak, value);
        if (value > 0) closed += 1;
      }
      expect(peak).toBeGreaterThan(0.95);
      expect(closed).toBeLessThan(260);
    }
  });

  it("glances at the visitor now and then, within what an eye can do", () => {
    const state = createMotionState();
    let pose = state.pose;
    for (let i = 0; i < 120; i++) {
      pose = stepMotion(state, frame({ elapsed: 6.4 + i / 60, pointerInside: true, pointerX: 1 }));
    }
    expect(glanceAt(7)).toBe(1);
    expect(glanceAt(2)).toBe(0);
    expect(pose.eyeYaw).toBeGreaterThan(EYE_REST.yaw + 0.3);
    expect(pose.eyeYaw).toBeLessThanOrEqual(EYE_LIMIT.yaw);
    expect(pose.yaw).toBeGreaterThan(0.1);
    expect(pose.eyePitch).toBeLessThanOrEqual(EYE_LIMIT.up);
  });

  it("looks down at the keys while a typo is being fixed", () => {
    const state = createMotionState();
    let pose = state.pose;
    for (let i = 0; i < 60; i++) {
      pose = stepMotion(state, frame({ elapsed: 1 + i / 60, fixingTypo: true }));
    }
    expect(pose.pitch).toBeLessThan(-0.08);
    expect(pose.eyePitch).toBeLessThan(EYE_REST.pitch - 0.1);
  });

  it("finds the default camera to his left and above", () => {
    const [x, y, z] = CAMERA.position;
    const angles = viewerAngles(x, y, z, { yaw: 0, pitch: 0 });
    expect(angles.yaw).toBeGreaterThan(0.3);
    expect(angles.yaw).toBeLessThan(1.2);
    expect(angles.pitch).toBeGreaterThan(0.1);
  });
});

describe("character geometry", () => {
  const parts = buildCharacter(0.5);

  it("builds sound, indexed meshes for every part", () => {
    for (const part of [
      parts.skin,
      parts.hair,
      parts.lids,
      parts.iris,
      parts.shirt,
      parts.trousers,
      parts.shoes,
    ]) {
      expect(isSound(part)).toBe(true);
    }
  });

  it("gives the lids a closed pose that matches vertex for vertex", () => {
    const closed = parts.lids.morphAttributes.position?.[0];
    const open = parts.lids.getAttribute("position");
    expect(closed?.count).toBe(open.count);
    let moved = 0;
    for (let i = 0; i < open.count; i++) {
      if (Math.abs(closed!.getY(i) - open.getY(i)) > 1e-4) moved += 1;
    }
    expect(moved).toBeGreaterThan(open.count / 10);
    expect(moved).toBeLessThan(open.count / 2 + 1);
  });

  it("keeps adult proportions: a head about 23 cm tall on a 12 cm neck", () => {
    const head = bounds(parts.skin);
    const hair = bounds(parts.hair);
    expect(head.max.y).toBeGreaterThan(0.1);
    expect(head.max.y).toBeLessThan(0.12);
    expect(head.max.x - head.min.x).toBeGreaterThan(0.15);
    expect(head.max.x - head.min.x).toBeLessThan(0.2);
    // The neck reaches below the collar, the hair stands above the skull.
    expect(head.min.y).toBeLessThan(CHARACTER.neckBase[1] - CHARACTER.headCenter[1]);
    expect(hair.max.y).toBeGreaterThan(head.max.y + 0.008);
    expect(hair.max.y).toBeLessThan(head.max.y + 0.04);
  });

  it("ends the shoulders just outside the shoulder anchors", () => {
    const shirt = bounds(parts.shirt);
    const reach = CHARACTER.shoulderRight[0] - CHARACTER.pelvis[0];
    const height = CHARACTER.shoulderRight[1] - CHARACTER.pelvis[1];
    expect(shirt.max.x).toBeGreaterThan(reach + 0.03);
    expect(shirt.max.x).toBeLessThan(reach + 0.06);
    expect(shirt.min.x).toBeCloseTo(-shirt.max.x, 3);
    expect(shirt.max.y).toBeGreaterThan(height + 0.03);
  });

  it("stands the shoes on the rug and keeps the knees under the desk", () => {
    const ground = PROPS.rug[1] * 2;
    expect(bounds(parts.shoes).min.y).toBeCloseTo(ground, 3);
    const trousers = bounds(parts.trousers);
    expect(trousers.max.y).toBeLessThan(0.7);
    expect(trousers.min.y).toBeGreaterThan(ground);
  });

  it("prints a small panel on the chest and nothing around it", () => {
    expect(printInk(-0.02, -0.015)).toBeGreaterThan(0.2);
    expect(printInk(PRINT.width, 0)).toBe(0);
    expect(printInk(0, PRINT.height)).toBe(0);
    expect(printInk(PRINT.width / 2, PRINT.height / 2)).toBe(0);
  });
});
