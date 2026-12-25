import { describe, expect, it } from "vitest";
import { KEYS, KEY_COUNT, keyIndex } from "@/components/three/scene/key-layout";
import {
  ATLAS_CELL,
  ATLAS_COLUMNS,
  TONE_ACCENT,
  TONE_ALPHA,
  TONE_MODIFIER,
  atlasCell,
  keyTone,
  legendFor,
} from "@/components/three/scene/keyboard-atlas";
import {
  DOWN_SLOT,
  RISING_SLOT,
  SHIFT_REACH,
  SHIFT_SLOT,
  keyDepth,
  keyPress,
  slotPress,
} from "@/components/three/scene/keyboard-press";
import { KEYBOARD } from "@/components/three/scene/layout";
import { getTypingScript } from "@/components/three/scene/runtime";
import { createTypingState, sampleTyping } from "@/components/three/scene/typing-sample";

const key = (id: string) => KEYS[keyIndex(id)]!;

describe("keyboard legend atlas", () => {
  it("gives every key its own cell inside the texture", () => {
    expect(ATLAS_COLUMNS * ATLAS_COLUMNS).toBeGreaterThanOrEqual(KEY_COUNT);
    const seen = new Set<string>();
    for (const def of KEYS) {
      const [u, v] = atlasCell(def.index);
      expect(u).toBeGreaterThanOrEqual(0);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(u + ATLAS_CELL).toBeLessThanOrEqual(1 + 1e-9);
      expect(v + ATLAS_CELL).toBeLessThanOrEqual(1 + 1e-9);
      seen.add(`${u.toFixed(4)}:${v.toFixed(4)}`);
    }
    expect(seen.size).toBe(KEY_COUNT);
  });

  it("uses one accent key, dark modifiers and light character keys", () => {
    const accents = KEYS.filter((def) => keyTone(def) === TONE_ACCENT);
    expect(accents.map((def) => def.id)).toEqual(["esc"]);
    for (const id of ["a", "z", "1", "semicolon", "space", "slash"]) {
      expect(keyTone(key(id)), id).toBe(TONE_ALPHA);
    }
    for (const id of ["tab", "caps", "shiftLeft", "enter", "backspace", "f5", "fn"]) {
      expect(keyTone(key(id)), id).toBe(TONE_MODIFIER);
    }
  });

  it("plans a legend for every key and draws arrows as icons", () => {
    expect(legendFor(key("space"))).toEqual({ kind: "none" });
    expect(legendFor(key("enter"))).toEqual({ kind: "icon", icon: "enter" });
    expect(legendFor(key("backspace"))).toEqual({ kind: "icon", icon: "backspace" });
    expect(legendFor(key("shiftRight"))).toEqual({ kind: "icon", icon: "shift" });
    expect(legendFor(key("2"))).toEqual({ kind: "dual", upper: "@", lower: "2" });
    const letter = legendFor(key("q"));
    const word = legendFor(key("ctrlLeft"));
    expect(letter.kind).toBe("single");
    expect(word.kind).toBe("single");
    if (letter.kind === "single" && word.kind === "single") {
      expect(letter.text).toBe("Q");
      // A word has to fit the same 1u cell as a letter.
      expect(word.size).toBeLessThan(letter.size);
    }
    for (const def of KEYS) {
      if (def.id !== "space") expect(legendFor(def).kind, def.id).not.toBe("none");
    }
  });
});

describe("key press shared by caps and fingertips", () => {
  const script = getTypingScript();
  const state = createTypingState();

  it("sinks exactly the keys named by the typing state, never more than the travel", () => {
    let pressedFrames = 0;
    for (let time = 0; time < 40; time += 0.013) {
      sampleTyping(script, time, state);
      for (let index = 0; index < KEY_COUNT; index++) {
        const depth = keyDepth(state, index);
        const named = state.presses.some((press) => press.keyIndex === index);
        expect(depth).toBeGreaterThanOrEqual(0);
        expect(depth).toBeLessThanOrEqual(KEYBOARD.keyTravel + 1e-12);
        if (!named) expect(depth).toBe(0);
        if (depth > 0) pressedFrames += 1;
      }
    }
    expect(pressedFrames).toBeGreaterThan(100);
    // About 700,000 assertions: give a loaded machine room instead of the 5 s default.
  }, 30_000);

  it("bottoms the struck key out at the moment of the strike", () => {
    const stroke = script.strokes[40]!;
    sampleTyping(script, stroke.time, state);
    expect(state.down.keyIndex).toBe(stroke.keyIndex);
    expect(keyPress(state, stroke.keyIndex)).toBeCloseTo(1, 5);
    expect(slotPress(state, DOWN_SLOT)).toBeCloseTo(1, 5);
  });

  it("lets the little finger reach shift before the key moves", () => {
    state.shift.keyIndex = keyIndex("shiftLeft");
    state.shift.envelope = SHIFT_REACH * 0.9;
    expect(slotPress(state, SHIFT_SLOT)).toBe(0);
    state.shift.envelope = 1;
    expect(slotPress(state, SHIFT_SLOT)).toBe(1);
    state.rising.keyIndex = -1;
    expect(slotPress(state, RISING_SLOT)).toBe(0);
  });
});
