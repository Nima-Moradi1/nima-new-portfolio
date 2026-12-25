import { Box3, Vector3, type BufferGeometry } from "three";
import { describe, expect, it } from "vitest";
import { DESK, LAMP, PROPS, RESUME, ROOM } from "@/components/three/scene/layout";
import { buildPhoneScreen, deskPaintedParts } from "@/components/three/scene/props/desk-objects";
import {
  buildLampBeam,
  buildLampBody,
  buildLampGlow,
  buildLampHitVolume,
} from "@/components/three/scene/props/lamp-geometry";
import { buildMug, MUG_HEIGHT } from "@/components/three/scene/props/mug";
import { leafPart, plantParts } from "@/components/three/scene/props/plant";
import { buildRug } from "@/components/three/scene/props/rug";
import {
  buildAtlasProps,
  buildPaintedProps,
} from "@/components/three/scene/props/static-geometry";
import { ANCHORS } from "@/components/three/scene/views";

function bounds(geometry: BufferGeometry): Box3 {
  geometry.computeBoundingBox();
  return geometry.boundingBox!;
}

function union(parts: BufferGeometry[]): Box3 {
  const box = new Box3();
  for (const part of parts) box.union(bounds(part));
  return box;
}

const EPSILON = 1e-6;

describe("static props", () => {
  const painted = buildPaintedProps();
  const box = bounds(painted);

  it("merges into one vertex-coloured mesh", () => {
    for (const name of ["position", "normal", "uv", "color"]) {
      expect(painted.getAttribute(name)).toBeDefined();
    }
    expect(painted.index).toBeNull();
  });

  it("stays inside the room: nothing in a wall or under the floor", () => {
    expect(box.min.y).toBeGreaterThanOrEqual(ROOM.floorY - EPSILON);
    expect(box.max.x).toBeLessThanOrEqual(ROOM.sideWallX + EPSILON);
    expect(box.max.z).toBeLessThanOrEqual(ROOM.rearWallZ + EPSILON);
    expect(box.min.x).toBeGreaterThan(ROOM.minX);
    expect(box.min.z).toBeGreaterThan(ROOM.minZ);
  });

  it("keeps the plant clear of both walls", () => {
    const plant = union(plantParts());
    expect(plant.min.y).toBeCloseTo(ROOM.floorY, 6);
    expect(plant.max.x).toBeLessThan(ROOM.sideWallX - 0.02);
    expect(plant.max.z).toBeLessThan(ROOM.rearWallZ - 0.02);
    expect(plant.max.y).toBeGreaterThan(0.9);
    expect(plant.max.y).toBeLessThan(1.4);
  });

  it("stands the desk objects on the desk, not in it", () => {
    const [x, , z] = PROPS.notebook;
    const desk = union(deskPaintedParts());
    // The headphones hang below the top; everything else starts on it.
    expect(desk.min.y).toBeGreaterThan(PROPS.headphones[1] - 0.06);
    const screen = bounds(buildPhoneScreen());
    expect(screen.min.y).toBeGreaterThan(DESK.surfaceY);
    expect(screen.max.y).toBeLessThan(DESK.surfaceY + 0.012);
    expect(Math.abs(x)).toBeLessThan(DESK.size[0] / 2);
    expect(Math.abs(z)).toBeLessThan(DESK.size[2] / 2);
  });

  it("rests the easel on the desk under the sheet", () => {
    const sheetCentre = new Vector3(...RESUME.position);
    const easel = deskPaintedParts().find((part) =>
      bounds(part).containsPoint(sheetCentre),
    );
    expect(easel).toBeDefined();
    expect(bounds(easel!).min.y).toBeGreaterThan(DESK.surfaceY - 0.003);
    expect(bounds(easel!).min.y).toBeLessThan(DESK.surfaceY + 0.003);
  });

  it("maps the printed parts into the atlas", () => {
    const atlas = buildAtlasProps();
    const uv = atlas.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) {
      expect(uv.getX(i)).toBeGreaterThanOrEqual(0);
      expect(uv.getX(i)).toBeLessThanOrEqual(1);
      expect(uv.getY(i)).toBeGreaterThanOrEqual(0);
      expect(uv.getY(i)).toBeLessThanOrEqual(1);
    }
    expect(bounds(atlas).max.z).toBeLessThanOrEqual(ROOM.rearWallZ + EPSILON);
  });

  it("models both sides of a leaf", () => {
    const leaf = leafPart(0.25, 0.13, 0.2);
    const normal = leaf.getAttribute("normal");
    // Every triangle of the upper side has a twin facing the other way.
    const sum = [0, 0, 0];
    for (let i = 0; i < normal.count; i++) {
      sum[0]! += normal.getX(i);
      sum[1]! += normal.getY(i);
      sum[2]! += normal.getZ(i);
    }
    expect(normal.count % 2).toBe(0);
    for (const component of sum) expect(component).toBeCloseTo(0, 4);
    expect(bounds(leaf).max.z).toBeCloseTo(0.25, 6);
  });

  it("lays the rug on the floor and the mug on its foot", () => {
    const rug = bounds(buildRug());
    expect(rug.min.y).toBeCloseTo(ROOM.floorY, 6);
    expect(rug.max.y).toBeLessThan(0.0105);
    const mug = bounds(buildMug(1));
    expect(mug.min.y).toBeCloseTo(0, 6);
    expect(mug.max.y).toBeCloseTo(MUG_HEIGHT, 6);
    expect(mug.max.z).toBeGreaterThan(0.055);
  });
});

describe("lamp geometry", () => {
  it("stands on the desk and reaches the head pivot", () => {
    const body = bounds(buildLampBody());
    expect(body.min.y).toBeCloseTo(LAMP.base[1], 6);
    expect(body.max.y).toBeGreaterThan(LAMP.headPivot[1]);
    expect(buildLampBody().getAttribute("color")).toBeDefined();
  });

  it("keeps the glowing parts inside the shade and the beam above the floor", () => {
    const glow = bounds(buildLampGlow());
    const body = bounds(buildLampBody());
    expect(body.containsBox(glow)).toBe(true);
    expect(bounds(buildLampBeam()).min.y).toBeGreaterThan(ROOM.floorY);
  });

  it("covers the click anchor and the foot with the hit volume", () => {
    const hit = bounds(buildLampHitVolume());
    expect(hit.containsPoint(new Vector3(...ANCHORS.lamp))).toBe(true);
    expect(
      hit.containsPoint(new Vector3(LAMP.base[0], LAMP.base[1] + 0.02, LAMP.base[2])),
    ).toBe(true);
  });
});
