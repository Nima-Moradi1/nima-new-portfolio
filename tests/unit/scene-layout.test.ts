import { describe, expect, it } from "vitest";
import {
  ARM,
  CHARACTER,
  DESK,
  FRAMES,
  KEYBOARD,
  LAMP,
  MONITOR,
  PROPS,
  RESUME,
  ROOM,
  SEAT,
  SHELF,
  WINDOW,
  keyboardToWorld,
  screenNormal,
} from "@/components/three/scene/layout";
import {
  ANCHORS,
  CAMERA,
  CAMERA_PRESETS,
  ORBIT,
  clampAzimuth,
  viewAngles,
} from "@/components/three/scene/views";

const deskMinX = DESK.center[0] - DESK.size[0] / 2;
const deskMaxX = DESK.center[0] + DESK.size[0] / 2;
const deskMinZ = DESK.center[2] - DESK.size[2] / 2;
const deskMaxZ = DESK.center[2] + DESK.size[2] / 2;

function onDesk([x, , z]: readonly number[], margin = 0) {
  return (
    x! >= deskMinX + margin &&
    x! <= deskMaxX - margin &&
    z! >= deskMinZ + margin &&
    z! <= deskMaxZ - margin
  );
}

describe("scene layout", () => {
  it("puts the desk surface at the top of the desk slab", () => {
    expect(DESK.center[1] + DESK.size[1] / 2).toBeCloseTo(DESK.surfaceY, 6);
    expect(DESK.surfaceY).toBeGreaterThan(0.7);
    expect(DESK.surfaceY).toBeLessThan(0.78);
  });

  it("keeps the furniture inside the two walls", () => {
    expect(deskMaxX).toBeLessThan(ROOM.sideWallX);
    expect(deskMaxZ).toBeLessThan(ROOM.rearWallZ);
    expect(SEAT.position[2]).toBeLessThan(ROOM.rearWallZ - 0.4);
    expect(PROPS.plant[0]).toBeLessThan(ROOM.sideWallX);
    expect(PROPS.plant[2]).toBeLessThan(ROOM.rearWallZ);
  });

  it("places everything that stands on the desk on the desk", () => {
    for (const point of [
      KEYBOARD.origin,
      MONITOR.standBase,
      LAMP.base,
      PROPS.mug,
      PROPS.phone,
      PROPS.notebook,
    ]) {
      expect(onDesk(point, 0.02)).toBe(true);
      expect(point[1]).toBeCloseTo(DESK.surfaceY, 6);
    }
    expect(onDesk(RESUME.position)).toBe(true);
    expect(RESUME.position[1]).toBeGreaterThan(DESK.surfaceY);
  });

  it("keeps the whole keyboard on the desk mat", () => {
    const halfWidth = KEYBOARD.caseSize[0] / 2;
    const halfDepth = KEYBOARD.caseSize[1] / 2;
    const [matX, , matZ] = DESK.matCenter;
    for (const [sx, sz] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ] as const) {
      const corner = keyboardToWorld(sx * halfWidth, 0, sz * halfDepth);
      expect(Math.abs(corner[0] - matX)).toBeLessThan(DESK.matSize[0] / 2);
      expect(Math.abs(corner[2] - matZ)).toBeLessThan(DESK.matSize[1] / 2);
    }
  });

  it("lets both arms reach the home row without overstretching", () => {
    const reach = ARM.upper + ARM.forearm;
    for (const shoulder of [CHARACTER.shoulderLeft, CHARACTER.shoulderRight]) {
      const wrist = keyboardToWorld(
        shoulder[0] < KEYBOARD.origin[0] ? -0.05 : 0.05,
        0.05,
        0.06,
      );
      const distance = Math.hypot(
        wrist[0] - shoulder[0],
        wrist[1] - shoulder[1],
        wrist[2] - shoulder[2],
      );
      expect(distance).toBeLessThan(reach * 0.97);
      expect(distance).toBeGreaterThan(Math.abs(ARM.upper - ARM.forearm));
    }
  });

  it("turns the screen towards the typist and the default camera", () => {
    const normal = screenNormal();
    expect(Math.hypot(...normal)).toBeCloseTo(1, 6);
    const toHead = CHARACTER.headCenter.map(
      (value, axis) => value - MONITOR.screenCenter[axis]!,
    );
    const toCamera = CAMERA.position.map(
      (value, axis) => value - MONITOR.screenCenter[axis]!,
    );
    const dot = (a: readonly number[], b: readonly number[]) =>
      a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!;
    expect(dot(normal, toHead)).toBeGreaterThan(0);
    expect(dot(normal, toCamera)).toBeGreaterThan(0);
  });

  it("hangs the window, frames and shelf on their walls", () => {
    expect(WINDOW.center[0]).toBe(ROOM.sideWallX);
    expect(WINDOW.center[1] + WINDOW.height / 2).toBeLessThan(ROOM.wallHeight);
    expect(FRAMES.portrait.center[0]).toBe(ROOM.sideWallX);
    expect(FRAMES.print.center[2]).toBe(ROOM.rearWallZ);
    expect(SHELF.center[0]).toBeLessThan(ROOM.sideWallX);
    // The portrait must not overlap the window opening.
    const windowMaxZ = WINDOW.center[2] + WINDOW.width / 2;
    const portraitMinZ = FRAMES.portrait.center[2] - FRAMES.portrait.size[0] / 2;
    expect(portraitMinZ).toBeGreaterThan(windowMaxZ);
  });

  it("aims the lamp at the desk from above", () => {
    expect(LAMP.headPivot[1]).toBeGreaterThan(DESK.surfaceY + 0.4);
    expect(onDesk(LAMP.aim)).toBe(true);
    expect(LAMP.aim[1]).toBeCloseTo(DESK.surfaceY, 6);
  });
});

describe("scene views", () => {
  const start = viewAngles(CAMERA);

  it("starts inside the orbit limits with room for one step each way", () => {
    expect(start.azimuth - ORBIT.minAzimuth).toBeGreaterThan(ORBIT.step);
    expect(ORBIT.maxAzimuth - start.azimuth).toBeGreaterThan(ORBIT.step);
    expect(start.polar).toBeGreaterThan(ORBIT.minPolar);
    expect(start.polar).toBeLessThan(ORBIT.maxPolar);
  });

  it("keeps the camera inside the room at both orbit limits", () => {
    const horizontal = start.distance * Math.sin(start.polar);
    for (const azimuth of [ORBIT.minAzimuth, ORBIT.maxAzimuth]) {
      const x = CAMERA.target[0] + horizontal * Math.sin(azimuth);
      const z = CAMERA.target[2] + horizontal * Math.cos(azimuth);
      expect(x).toBeLessThan(ROOM.sideWallX);
      expect(z).toBeLessThan(ROOM.rearWallZ);
      expect(x).toBeGreaterThan(ROOM.minX);
      expect(z).toBeGreaterThan(ROOM.minZ);
    }
  });

  it("clamps requested azimuths to the limits", () => {
    expect(clampAzimuth(-10)).toBe(ORBIT.minAzimuth);
    expect(clampAzimuth(10)).toBe(ORBIT.maxAzimuth);
    expect(clampAzimuth(start.azimuth)).toBe(start.azimuth);
  });

  it("uses the default camera for the default preset", () => {
    expect(CAMERA_PRESETS.default.position).toEqual(CAMERA.position);
    expect(CAMERA_PRESETS.default.target).toEqual(CAMERA.target);
    expect(CAMERA_PRESETS.default.fov).toBe(CAMERA.fov);
  });

  it("keeps every preset camera inside the room and above the floor", () => {
    for (const view of Object.values(CAMERA_PRESETS)) {
      expect(view.position[0]).toBeLessThan(ROOM.sideWallX);
      expect(view.position[2]).toBeLessThan(ROOM.rearWallZ);
      expect(view.position[1]).toBeGreaterThan(0.3);
      expect(view.position[1]).toBeLessThan(ROOM.wallHeight);
      expect(view.fov).toBeGreaterThanOrEqual(24);
      expect(view.fov).toBeLessThanOrEqual(45);
    }
  });

  it("defines an anchor for every interactive or tested object", () => {
    expect(Object.keys(ANCHORS).sort()).toEqual(
      ["face", "keyboard", "lamp", "monitor", "mug", "portrait", "resume"].sort(),
    );
    for (const anchor of Object.values(ANCHORS)) {
      expect(anchor.every(Number.isFinite)).toBe(true);
      expect(anchor[0]).toBeLessThanOrEqual(ROOM.sideWallX);
      expect(anchor[2]).toBeLessThanOrEqual(ROOM.rearWallZ);
    }
  });
});
