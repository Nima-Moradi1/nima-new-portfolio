/**
 * The floor plant in the corner behind the chair: a terracotta pot and a
 * dozen broad leaves on arching stems. Deterministic (seeded), so the room
 * and its still image never disagree.
 *
 * The plant stands close to two walls. Stems that would lean towards a wall
 * are kept more upright, so no leaf ends up inside the plaster; a unit test
 * checks the bounds.
 */

import { BufferAttribute, BufferGeometry } from "three";
import { cylinderPart, paint, place } from "../geometry";
import { PROPS, type Vec3 } from "../layout";
import { createRandom, lerp } from "../math";
import { INK } from "./colors";
import { lathePart, taperPart, type Profile } from "./parts";

const POT: Profile = [
  [0, 0],
  [0.102, 0],
  [0.108, 0.006],
  [0.142, 0.248],
  [0.15, 0.254],
  [0.152, 0.274],
  [0.148, 0.28],
  [0.138, 0.28],
  [0.136, 0.258],
];
const SOIL_Y = 0.26;
const LEAF_COUNT = 12;
const GOLDEN_ANGLE = 2.39996;

/**
 * One leaf lying along +Z with its upper side towards +Y: pointed at both
 * ends, folded along the midrib and drooping towards the tip. Both sides
 * are modelled, so it works with a single-sided material.
 */
export function leafPart(length: number, width: number, droop: number): BufferGeometry {
  const rows = 8;
  const columns = 4;
  const positions: number[] = [];
  const uvs: number[] = [];
  for (let row = 0; row <= rows; row++) {
    const v = row / rows;
    const half = (width / 2) * Math.pow(Math.sin(Math.PI * Math.pow(v, 0.72)), 0.85);
    for (let column = 0; column <= columns; column++) {
      const u = (column / columns) * 2 - 1;
      positions.push(
        u * half,
        Math.abs(u) * half * 0.36 - droop * length * v * v,
        v * length,
      );
      uvs.push(column / columns, v);
    }
  }
  const upper: number[] = [];
  const lower: number[] = [];
  const stride = columns + 1;
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const a = row * stride + column;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      upper.push(a, c, b, b, c, d);
      lower.push(a, b, c, b, d, c);
    }
  }
  const side = (index: number[]) => {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
    geometry.setAttribute("uv", new BufferAttribute(new Float32Array(uvs), 2));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    return geometry.toNonIndexed();
  };
  const top = side(upper);
  const bottom = side(lower);
  const merged = new BufferGeometry();
  for (const name of ["position", "normal", "uv"] as const) {
    const first = top.getAttribute(name);
    const second = bottom.getAttribute(name);
    const data = new Float32Array(first.array.length + second.array.length);
    data.set(first.array as Float32Array, 0);
    data.set(second.array as Float32Array, first.array.length);
    merged.setAttribute(name, new BufferAttribute(data, first.itemSize));
  }
  top.dispose();
  bottom.dispose();
  return merged;
}

/** How freely a stem may lean in direction `azimuth` (1 = into the room). */
function freedom(azimuth: number): number {
  const towardsSideWall = Math.max(0, Math.cos(azimuth));
  const towardsRearWall = Math.max(0, Math.sin(azimuth));
  return Math.max(0.12, 1 - 0.8 * towardsSideWall - 0.8 * towardsRearWall);
}

export function plantParts(): BufferGeometry[] {
  const [x, y, z] = PROPS.plant;
  const random = createRandom(0x1eaf);
  const parts: BufferGeometry[] = [
    paint(place(lathePart(POT, 32), PROPS.plant), INK.terracotta),
    paint(cylinderPart(0.137, 0.137, 0.004, [x, y + SOIL_Y, z], 24), INK.soil, 0.55),
  ];
  for (let index = 0; index < LEAF_COUNT; index++) {
    const azimuth = index * GOLDEN_ANGLE + 0.4;
    const free = freedom(azimuth);
    const age = index / (LEAF_COUNT - 1);
    // Old leaves are low and lean out, young ones stand tall in the middle.
    const stemLength = lerp(0.3, 0.68, age) + random() * 0.06;
    const lean = lerp(0.5, 0.14, age) * free + 0.05;
    const leafLength = lerp(0.27, 0.2, age) + random() * 0.03;
    const cos = Math.cos(azimuth);
    const sin = Math.sin(azimuth);
    let point: Vec3 = [x + cos * 0.03, y + SOIL_Y, z + sin * 0.03];
    const segments = 4;
    for (let segment = 0; segment < segments; segment++) {
      const bend = lean * ((segment + 0.5) / segments);
      const step = stemLength / segments;
      const next: Vec3 = [
        point[0] + Math.sin(bend) * cos * step,
        point[1] + Math.cos(bend) * step,
        point[2] + Math.sin(bend) * sin * step,
      ];
      parts.push(
        paint(
          taperPart(point, next, lerp(0.0075, 0.0045, segment / segments), lerp(0.0075, 0.0045, (segment + 1) / segments), 6),
          INK.stem,
          0.9,
        ),
      );
      point = next;
    }
    // The leaf continues the stem and tips over under its own weight.
    const tilt = Math.min(1.1, lean + 0.35 + 0.45 * free);
    const leaf = leafPart(leafLength, leafLength * lerp(0.56, 0.5, age), 0.16 + 0.2 * free);
    leaf.rotateX(tilt - Math.PI / 2);
    leaf.rotateY(Math.PI / 2 - azimuth);
    leaf.translate(point[0], point[1], point[2]);
    parts.push(
      paint(leaf, index % 3 === 0 ? INK.leafDark : INK.leaf, 0.82 + random() * 0.3),
    );
  }
  return parts;
}
