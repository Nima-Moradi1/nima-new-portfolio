import { describe, expect, it } from "vitest";
import {
  BACKSPACE_KEY,
  ENTER_KEY,
  FINGER_REST,
  HOME_CENTER_X,
  INDEX,
  KEYS,
  KEY_COUNT,
  LEFT,
  PINKY,
  RIGHT,
  SHIFT_LEFT_KEY,
  SHIFT_RIGHT_KEY,
  SPACE_KEY,
  THUMB,
  charForKey,
  keyIndex,
  neighbourLetterKey,
  strokeForChar,
} from "@/components/three/scene/key-layout";
import { KEYBOARD } from "@/components/three/scene/layout";

describe("key layout", () => {
  it("describes a compact keyboard with unique ids and stable indices", () => {
    expect(KEY_COUNT).toBeGreaterThanOrEqual(70);
    expect(KEY_COUNT).toBeLessThanOrEqual(90);
    expect(new Set(KEYS.map((key) => key.id)).size).toBe(KEY_COUNT);
    KEYS.forEach((key, index) => expect(key.index).toBe(index));
    expect(() => keyIndex("nope")).toThrow();
  });

  it("fits every cap inside the keyboard case", () => {
    const halfWidth = KEYBOARD.caseSize[0] / 2;
    const halfDepth = KEYBOARD.caseSize[1] / 2;
    for (const key of KEYS) {
      expect(Math.abs(key.x) + key.width / 2).toBeLessThanOrEqual(halfWidth);
      expect(Math.abs(key.z) + key.depth / 2).toBeLessThanOrEqual(halfDepth);
      expect(key.width).toBeGreaterThan(0.008);
      expect(key.depth).toBeGreaterThan(0.005);
    }
  });

  it("never lets two caps overlap", () => {
    for (let a = 0; a < KEYS.length; a += 1) {
      for (let b = a + 1; b < KEYS.length; b += 1) {
        const first = KEYS[a]!;
        const second = KEYS[b]!;
        const overlapX =
          Math.abs(first.x - second.x) < (first.width + second.width) / 2 - 1e-6;
        const overlapZ =
          Math.abs(first.z - second.z) < (first.depth + second.depth) / 2 - 1e-6;
        expect(overlapX && overlapZ, `${first.id} overlaps ${second.id}`).toBe(false);
      }
    }
  });

  it("assigns touch-typing hands and fingers", () => {
    const key = (id: string) => KEYS[keyIndex(id)]!;
    expect(key("f")).toMatchObject({ hand: LEFT, finger: INDEX });
    expect(key("j")).toMatchObject({ hand: RIGHT, finger: INDEX });
    expect(key("a")).toMatchObject({ hand: LEFT, finger: PINKY });
    expect(key("semicolon")).toMatchObject({ hand: RIGHT, finger: PINKY });
    expect(KEYS[SPACE_KEY]!.finger).toBe(THUMB);
    expect(KEYS[ENTER_KEY]!.hand).toBe(RIGHT);
    expect(KEYS[BACKSPACE_KEY]!.hand).toBe(RIGHT);
    // Left-hand keys sit left of right-hand keys in the home row.
    expect(key("f").x).toBeLessThan(key("j").x);
    expect(HOME_CENTER_X).toBeCloseTo((key("f").x + key("j").x) / 2, 9);
  });

  it("maps every printable ASCII character to a stroke", () => {
    for (let code = 0x20; code <= 0x7e; code += 1) {
      const char = String.fromCharCode(code);
      expect(strokeForChar(char), `stroke for "${char}"`).toBeDefined();
    }
    expect(strokeForChar("\n")?.keyIndex).toBe(ENTER_KEY);
    expect(strokeForChar(" ")?.keyIndex).toBe(SPACE_KEY);
    expect(strokeForChar("é")).toBeUndefined();
  });

  it("holds shift with the opposite hand", () => {
    expect(strokeForChar("a")?.shiftKeyIndex).toBe(-1);
    expect(strokeForChar("A")).toEqual({
      keyIndex: keyIndex("a"),
      shiftKeyIndex: SHIFT_RIGHT_KEY,
    });
    expect(strokeForChar("J")?.shiftKeyIndex).toBe(SHIFT_LEFT_KEY);
    expect(strokeForChar("{")?.shiftKeyIndex).toBe(SHIFT_LEFT_KEY);
  });

  it("round-trips unshifted characters through their key", () => {
    for (const char of "abcxyz0123456789-=[];',./ ") {
      const stroke = strokeForChar(char)!;
      expect(stroke.shiftKeyIndex).toBe(-1);
      expect(charForKey(stroke.keyIndex)).toBe(char);
    }
    expect(charForKey(SHIFT_LEFT_KEY)).toBe("");
    expect(charForKey(-1)).toBe("");
  });

  it("finds a neighbouring letter for planned typos", () => {
    const f = keyIndex("f");
    expect(KEYS[neighbourLetterKey(f, 1)]!.id).toBe("g");
    expect(KEYS[neighbourLetterKey(f, -1)]!.id).toBe("d");
    // "a" has no letter on its left, so the other side is used.
    expect(KEYS[neighbourLetterKey(keyIndex("a"), -1)]!.id).toBe("s");
    expect(neighbourLetterKey(SPACE_KEY, 1)).toBe(-1);
    expect(neighbourLetterKey(-5, 1)).toBe(-1);
  });

  it("rests the fingers on the home row and the thumbs on the space bar", () => {
    const space = KEYS[SPACE_KEY]!;
    for (const hand of [LEFT, RIGHT] as const) {
      expect(FINGER_REST[hand]).toHaveLength(5);
      const [thumbX, thumbZ] = FINGER_REST[hand]![THUMB]!;
      expect(Math.abs(thumbX - space.x)).toBeLessThan(space.width / 2);
      expect(Math.abs(thumbZ - space.z)).toBeLessThan(space.depth / 2);
    }
    expect(FINGER_REST[LEFT]![INDEX]).toEqual([
      KEYS[keyIndex("f")]!.x,
      KEYS[keyIndex("f")]!.z,
    ]);
    expect(FINGER_REST[RIGHT]![PINKY]).toEqual([
      KEYS[keyIndex("semicolon")]!.x,
      KEYS[keyIndex("semicolon")]!.z,
    ]);
  });
});
