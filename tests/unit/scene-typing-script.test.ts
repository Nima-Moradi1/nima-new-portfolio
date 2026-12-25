import { describe, expect, it } from "vitest";
import { BACKSPACE_KEY, KEYS, strokeForChar } from "@/components/three/scene/key-layout";
import { SNIPPETS, VISIBLE_LINES } from "@/components/three/scene/snippets";
import {
  createTypingState,
  nextSnippetTime,
  openingTime,
  sampleTyping,
  settledTime,
  snippetStartTime,
} from "@/components/three/scene/typing-sample";
import {
  ATTACK_SECONDS,
  RELEASE_SECONDS,
  buildTypingScript,
} from "@/components/three/scene/typing-script";

const script = buildTypingScript();

describe("typing script", () => {
  it("is deterministic", () => {
    const again = buildTypingScript();
    expect(again.duration).toBe(script.duration);
    expect(again.strokes.length).toBe(script.strokes.length);
    expect(again.strokes[137]).toEqual(script.strokes[137]);
  });

  it("lays the snippets out back to back", () => {
    expect(script.tracks).toHaveLength(SNIPPETS.length);
    let cursor = 0;
    script.tracks.forEach((track, index) => {
      expect(track.snippetIndex).toBe(index);
      expect(track.code).toBe(SNIPPETS[index]!.code);
      expect(track.start).toBeCloseTo(cursor, 9);
      expect(track.typingEnd).toBeGreaterThan(track.start);
      expect(track.holdEnd).toBeGreaterThan(track.typingEnd);
      expect(track.end).toBeGreaterThan(track.holdEnd);
      cursor = track.end;
    });
    expect(script.duration).toBeCloseTo(cursor, 9);
  });

  it("types every snippet completely, in order, at a human pace", () => {
    for (const track of script.tracks) {
      const strokes = script.strokes.slice(track.firstStroke, track.strokeEnd);
      expect(strokes.at(-1)!.charCount).toBe(track.code.length);
      expect(strokes.at(-1)!.typo).toBe("");
      let previousTime = track.start;
      for (const stroke of strokes) {
        expect(stroke.time).toBeGreaterThan(previousTime);
        // No key is struck faster than a very quick typist could.
        expect(stroke.time - previousTime).toBeGreaterThan(0.03);
        expect(stroke.time).toBeLessThanOrEqual(track.typingEnd);
        expect(stroke.keyIndex).toBeGreaterThanOrEqual(0);
        expect(stroke.keyIndex).toBeLessThan(KEYS.length);
        previousTime = stroke.time;
      }
      const seconds = track.typingEnd - track.start;
      const charsPerSecond = track.code.length / seconds;
      expect(charsPerSecond).toBeGreaterThan(3);
      expect(charsPerSecond).toBeLessThan(14);
    }
  });

  it("strikes the key that produces each character", () => {
    const track = script.tracks[0]!;
    let visible = 0;
    for (let i = track.firstStroke; i < track.strokeEnd; i += 1) {
      const stroke = script.strokes[i]!;
      if (stroke.typo === "" && stroke.charCount === visible + 1) {
        const expected = strokeForChar(track.code[visible]!)!;
        expect(stroke.keyIndex).toBe(expected.keyIndex);
        expect(stroke.shiftKeyIndex).toBe(expected.shiftKeyIndex);
      }
      visible = stroke.charCount;
    }
  });

  it("makes a few typos and backspaces every one of them", () => {
    let episodes = 0;
    let previousTypo = "";
    for (const stroke of script.strokes) {
      if (stroke.typo.length < previousTypo.length) {
        // A wrong character only ever disappears through backspace.
        expect(stroke.keyIndex).toBe(BACKSPACE_KEY);
      }
      if (stroke.typo !== "" && previousTypo === "") episodes += 1;
      previousTypo = stroke.typo;
    }
    expect(episodes).toBeGreaterThan(0);
    expect(episodes).toBeLessThan(script.strokes.length * 0.05);
    for (const track of script.tracks) {
      expect(script.strokes[track.strokeEnd - 1]!.typo).toBe("");
    }
  });

  it("scrolls only as far as needed to keep the cursor on screen", () => {
    for (const track of script.tracks) {
      for (let i = track.firstStroke; i < track.strokeEnd; i += 1) {
        const stroke = script.strokes[i]!;
        const row = track.rows[stroke.charCount]!;
        expect(stroke.scrollTo).toBeGreaterThanOrEqual(0);
        expect(row - stroke.scrollTo).toBeLessThan(VISIBLE_LINES);
        expect(row - stroke.scrollTo).toBeGreaterThanOrEqual(0);
      }
    }
  });
});

describe("typing sampler", () => {
  it("is a pure function of time and reuses the state object", () => {
    const state = createTypingState();
    const presses = state.presses;
    const first = { ...sampleTyping(script, 12.345, state) };
    sampleTyping(script, 80, state);
    const second = sampleTyping(script, 12.345, state);
    expect(second).toBe(state);
    expect(state.presses).toBe(presses);
    expect(second.charCount).toBe(first.charCount);
    expect(second.revision).toBe(first.revision);
    expect(second.cursorRow).toBe(first.cursorRow);
    expect(second.cursorCol).toBe(first.cursorCol);
  });

  it("starts each snippet empty and ends it complete", () => {
    const state = createTypingState();
    script.tracks.forEach((track, index) => {
      sampleTyping(script, snippetStartTime(script, index) + 0.001, state);
      expect(state.snippetIndex).toBe(index);
      expect(state.charCount).toBe(0);
      expect(state.phase).toBe("typing");
      sampleTyping(script, settledTime(script, index), state);
      expect(state.phase).toBe("hold");
      expect(state.charCount).toBe(track.code.length);
      expect(state.typo).toBe("");
      expect(state.resting).toBe(true);
      expect(state.down.envelope).toBe(0);
      expect(state.rising.envelope).toBe(0);
    });
  });

  it("presses the struck key fully at the strike and releases it after", () => {
    const state = createTypingState();
    const stroke = script.strokes[40]!;
    sampleTyping(script, stroke.time, state);
    expect(state.down.keyIndex).toBe(stroke.keyIndex);
    expect(state.down.envelope).toBeCloseTo(1, 6);
    expect(state.down.hand).toBe(KEYS[stroke.keyIndex]!.hand);
    expect(state.down.finger).toBe(KEYS[stroke.keyIndex]!.finger);

    sampleTyping(script, stroke.time - ATTACK_SECONDS / 2, state);
    expect(state.rising.keyIndex).toBe(stroke.keyIndex);
    expect(state.rising.envelope).toBeGreaterThan(0);
    expect(state.rising.envelope).toBeLessThan(1);

    const next = script.strokes[41]!;
    const after = Math.min(stroke.time + RELEASE_SECONDS, next.time - 1e-4);
    sampleTyping(script, after, state);
    expect(state.down.envelope).toBeLessThan(0.5);
  });

  it("changes the revision exactly when the visible text changes", () => {
    const state = createTypingState();
    const stroke = script.strokes[60]!;
    const before = sampleTyping(script, stroke.time - 0.001, state).revision;
    const at = sampleTyping(script, stroke.time + 0.001, state).revision;
    const later = sampleTyping(script, stroke.time + 0.002, state).revision;
    expect(at).not.toBe(before);
    expect(later).toBe(at);
  });

  it("loops without repeating a revision", () => {
    const state = createTypingState();
    const first = sampleTyping(script, 5, state).revision;
    const charCount = state.charCount;
    const second = sampleTyping(script, 5 + script.duration, state);
    expect(second.loop).toBe(1);
    expect(second.charCount).toBe(charCount);
    expect(second.revision).not.toBe(first);
  });

  it("skips to the next snippet and wraps into the next loop", () => {
    const first = nextSnippetTime(script, 1);
    expect(first).toBeCloseTo(script.tracks[1]!.start, 9);
    const last = script.tracks.at(-1)!;
    expect(nextSnippetTime(script, last.start + 1)).toBeCloseTo(script.duration, 9);
    expect(nextSnippetTime(script, script.duration + 1)).toBeCloseTo(
      script.duration + script.tracks[1]!.start,
      9,
    );
  });

  it("opens a few lines into the first snippet", () => {
    const state = sampleTyping(script, openingTime(script), createTypingState());
    expect(state.snippetIndex).toBe(0);
    expect(state.phase).toBe("typing");
    expect(state.cursorRow).toBeGreaterThanOrEqual(5);
    expect(state.charCount).toBeGreaterThan(40);
  });
});
