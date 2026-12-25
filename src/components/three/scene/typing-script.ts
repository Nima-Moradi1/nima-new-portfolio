/**
 * The one clock behind the typing illusion.
 *
 * `buildTypingScript` turns the snippets into a deterministic timeline of key
 * strikes with a human cadence: uneven intervals, slower shifted symbols,
 * pauses at line starts, the odd "thinking" pause, and a few typos that are
 * noticed and backspaced. `sampleTyping` (typing-sample.ts) is then a pure
 * function of time: for any moment it reports the text on screen, the cursor,
 * the key going down, the finger pressing it and a 0..1 press envelope. The
 * monitor, the keyboard and the arms all read the same sampled state, so they
 * can never drift.
 */

import {
  BACKSPACE_KEY,
  KEYS,
  charForKey,
  neighbourLetterKey,
  strokeForChar,
  type Finger,
  type Hand,
} from "./key-layout";
import { createRandom } from "./math";
import { SNIPPETS, VISIBLE_LINES, type Snippet } from "./snippets";

/** Time a finger takes to travel down before the strike. */
export const ATTACK_SECONDS = 0.06;
/** Time the key and the finger take to come back up after the strike. */
export const RELEASE_SECONDS = 0.1;

const LEAD_IN_SECONDS = 0.7;
const HOLD_SECONDS = 3.4;
const TRANSITION_SECONDS = 0.9;
/** Time the editor takes to scroll one line. */
export const SCROLL_SECONDS = 0.28;
const TYPO_RATE = 0.024;
const TYPO_MIN_GAP = 30;
const SCRIPT_SEED = 0x5eed;

export type TypingPhase = "typing" | "hold" | "transition";

export type KeyPress = {
  /** Index into KEYS, or -1 when this slot is empty. */
  keyIndex: number;
  hand: Hand;
  finger: Finger;
  /** 0 = untouched, 1 = fully pressed. */
  envelope: number;
};

export type TypingState = {
  /** Script time in seconds as passed to `sampleTyping`. */
  time: number;
  /** Completed passes through every snippet. */
  loop: number;
  snippetIndex: number;
  /** "typing" while keys are struck, "hold" on finished code, then "transition". */
  phase: TypingPhase;
  /** 0..1 inside the current phase. */
  phaseProgress: number;
  /** The screen shows `code.slice(0, charCount) + typo`. */
  charCount: number;
  /** Wrong characters not yet backspaced; a shared string, never allocated per frame. */
  typo: string;
  cursorRow: number;
  cursorCol: number;
  /** Lines scrolled off the top; fractional while the scroll eases. */
  scrollOffset: number;
  /** Changes exactly when the visible text changes: repaint when it differs. */
  revision: number;
  /** The key struck most recently; its envelope decays from 1 to 0. */
  down: KeyPress;
  /** The key about to be struck; its envelope rises from 0 to 1. */
  rising: KeyPress;
  /** The shift key held for `down` or `rising`, if either needs one. */
  shift: KeyPress;
  /** [down, rising, shift], for loops that treat every moving key alike. */
  presses: readonly [KeyPress, KeyPress, KeyPress];
  /** Seconds until the next strike; Infinity when the snippet is finished. */
  secondsToNext: number;
  /** Seconds since the last strike; Infinity before the first one. */
  secondsSinceLast: number;
  /** True when the hands should relax on the home row. */
  resting: boolean;
};

type Stroke = {
  readonly time: number;
  readonly keyIndex: number;
  readonly shiftKeyIndex: number;
  readonly charCount: number;
  readonly typo: string;
  readonly scrollFrom: number;
  readonly scrollTo: number;
  readonly scrollTime: number;
};

export type SnippetTrack = {
  readonly snippetIndex: number;
  readonly code: string;
  readonly start: number;
  readonly typingEnd: number;
  readonly holdEnd: number;
  readonly end: number;
  /** Range of this track in `TypingScript.strokes`: [firstStroke, strokeEnd). */
  readonly firstStroke: number;
  readonly strokeEnd: number;
  /** Cursor row and column when `n` characters are visible. */
  readonly rows: Uint16Array;
  readonly cols: Uint16Array;
};

export type TypingScript = {
  /** Length of one full loop in seconds. */
  readonly duration: number;
  readonly tracks: readonly SnippetTrack[];
  readonly strokes: readonly Stroke[];
};

const LETTER = /^[a-zA-Z]$/;
const LOWER = /^[a-z]$/;

function cursorTables(code: string) {
  const rows = new Uint16Array(code.length + 1);
  const cols = new Uint16Array(code.length + 1);
  let row = 0;
  let col = 0;
  for (let i = 0; i < code.length; i++) {
    rows[i] = row;
    cols[i] = col;
    if (code[i] === "\n") {
      row += 1;
      col = 0;
    } else {
      col += 1;
    }
  }
  rows[code.length] = row;
  cols[code.length] = col;
  return { rows, cols };
}

function strikeInterval(
  char: string,
  previousChar: string,
  keyIndex: number,
  previousKey: number,
  shifted: boolean,
  random: () => number,
): number {
  let seconds = 0.105 + random() * 0.07;
  const key = KEYS[keyIndex]!;
  const previous = previousKey >= 0 ? KEYS[previousKey]! : undefined;
  if (previous) {
    const sameFinger =
      previous.hand === key.hand && previous.finger === key.finger;
    if (sameFinger && previousKey !== keyIndex) seconds += 0.045;
    if (previous.hand !== key.hand) seconds -= 0.012;
  }
  if (shifted) seconds += 0.07;
  if (/[0-9]/.test(char)) seconds += 0.05;
  else if (!LETTER.test(char) && char !== " " && char !== "\n") seconds += 0.045;
  if (char === "\n") seconds += 0.08;
  if (previousChar === "\n") seconds += 0.26 + random() * 0.3;
  if (previousChar === " ") {
    seconds += 0.03;
    // Now and then he stops to think before the next word.
    if (random() < 0.07) seconds += 0.5 + random() * 0.6;
  }
  return seconds;
}

function buildTrack(
  snippet: Snippet,
  snippetIndex: number,
  start: number,
  strokes: Stroke[],
  random: () => number,
): SnippetTrack {
  const { code } = snippet;
  const { rows, cols } = cursorTables(code);
  const firstStroke = strokes.length;
  let time = start + LEAD_IN_SECONDS;
  let count = 0;
  let previousKey = -1;
  let previousChar = "\n";
  let sinceTypo = TYPO_MIN_GAP / 2;
  let scrollFrom = 0;
  let scrollTo = 0;
  let scrollTime = start;

  const push = (
    keyIndex: number,
    shiftKeyIndex: number,
    charCount: number,
    typo: string,
  ) => {
    strokes.push({
      time,
      keyIndex,
      shiftKeyIndex,
      charCount,
      typo,
      scrollFrom,
      scrollTo,
      scrollTime,
    });
    previousKey = keyIndex;
  };

  while (count < code.length) {
    const char = code[count]!;
    const stroke = strokeForChar(char);
    if (!stroke) {
      throw new Error(
        `Snippet "${snippet.id}" contains an untypeable character: ${JSON.stringify(char)}`,
      );
    }
    const nextChar = code[count + 1] ?? "";

    if (
      LOWER.test(char) &&
      LOWER.test(nextChar) &&
      sinceTypo >= TYPO_MIN_GAP &&
      random() < TYPO_RATE
    ) {
      const wrongKey = neighbourLetterKey(
        stroke.keyIndex,
        random() < 0.5 ? -1 : 1,
      );
      if (wrongKey >= 0) {
        // A slip onto the neighbouring key, sometimes one more letter before
        // he notices, a beat, then backspaces.
        let typo = charForKey(wrongKey);
        time += strikeInterval(char, previousChar, wrongKey, previousKey, false, random);
        push(wrongKey, -1, count, typo);
        if (random() < 0.4) {
          const follow = strokeForChar(nextChar)!;
          time += strikeInterval(nextChar, char, follow.keyIndex, previousKey, false, random);
          typo += nextChar;
          push(follow.keyIndex, -1, count, typo);
        }
        time += 0.26 + random() * 0.2;
        while (typo.length > 0) {
          time += 0.105 + random() * 0.03;
          typo = typo.slice(0, -1);
          push(BACKSPACE_KEY, -1, count, typo);
        }
        time += 0.1 + random() * 0.1;
        sinceTypo = 0;
      }
    }

    time += strikeInterval(
      char,
      previousChar,
      stroke.keyIndex,
      previousKey,
      stroke.shiftKeyIndex >= 0,
      random,
    );
    count += 1;
    if (char === "\n") {
      // The editor indents the new line; he never types leading spaces.
      while (code[count] === " ") count += 1;
      const target = Math.max(0, rows[count]! - (VISIBLE_LINES - 1));
      if (target !== scrollTo) {
        scrollFrom = scrollTo;
        scrollTo = target;
        scrollTime = time;
      }
    }
    push(stroke.keyIndex, stroke.shiftKeyIndex, count, "");
    previousChar = char;
    sinceTypo += 1;
  }

  const typingEnd = time + RELEASE_SECONDS;
  const holdEnd = typingEnd + HOLD_SECONDS;
  return {
    snippetIndex,
    code,
    start,
    typingEnd,
    holdEnd,
    end: holdEnd + TRANSITION_SECONDS,
    firstStroke,
    strokeEnd: strokes.length,
    rows,
    cols,
  };
}

/** Build the deterministic timeline for `snippets`. Call once and keep it. */
export function buildTypingScript(
  snippets: readonly Snippet[] = SNIPPETS,
  seed: number = SCRIPT_SEED,
): TypingScript {
  if (snippets.length === 0) throw new Error("At least one snippet is required");
  const random = createRandom(seed);
  const strokes: Stroke[] = [];
  const tracks: SnippetTrack[] = [];
  let start = 0;
  snippets.forEach((snippet, index) => {
    const track = buildTrack(snippet, index, start, strokes, random);
    tracks.push(track);
    start = track.end;
  });
  return { duration: start, tracks, strokes };
}
