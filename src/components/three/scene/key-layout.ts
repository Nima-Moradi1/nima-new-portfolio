/**
 * Key rectangles of a modern low-profile 75% keyboard (ANSI), the
 * character-to-key map and the touch-typing finger map.
 *
 * Everything is in keyboard-local metres: the origin is the centre of the
 * keyboard footprint on the desk, +x is the typist's right, +z points at the
 * typist. `KEYS[i].index === i`, so the index doubles as the instance id of
 * the keycap InstancedMesh and as `keyIndex` in the typing state.
 */

import { KEYBOARD } from "./layout";

export const LEFT = 0;
export const RIGHT = 1;
export type Hand = typeof LEFT | typeof RIGHT;

export const THUMB = 0;
export const INDEX = 1;
export const MIDDLE = 2;
export const RING = 3;
export const PINKY = 4;
export type Finger =
  typeof THUMB | typeof INDEX | typeof MIDDLE | typeof RING | typeof PINKY;

export type KeyDef = {
  readonly index: number;
  readonly id: string;
  /** Legend printed on the cap; empty for the space bar. */
  readonly label: string;
  /** Secondary (shifted) legend, or an empty string. */
  readonly shiftLabel: string;
  /** 0 = function row, 1 = numbers, 2 = QWERTY, 3 = home, 4 = bottom, 5 = space. */
  readonly row: number;
  /** Cap centre. */
  readonly x: number;
  readonly z: number;
  /** Cap footprint with the gap to its neighbours already removed. */
  readonly width: number;
  readonly depth: number;
  /** The hand and finger that press this key when touch typing. */
  readonly hand: Hand;
  readonly finger: Finger;
};

export type KeyStroke = {
  readonly keyIndex: number;
  /** Shift key held by the opposite hand, or -1 when no shift is needed. */
  readonly shiftKeyIndex: number;
};

/** [id, label, shiftLabel, width in units, hand, finger] */
type KeySpec = readonly [string, string, string, number, Hand, Finger];

const L = LEFT;
const R = RIGHT;

const FUNCTION_LABELS = [
  "esc",
  "F1",
  "F2",
  "F3",
  "F4",
  "F5",
  "F6",
  "F7",
  "F8",
  "F9",
  "F10",
  "F11",
  "F12",
  "del",
] as const;
const FUNCTION_FINGERS: readonly (readonly [Hand, Finger])[] = [
  [L, PINKY],
  [L, PINKY],
  [L, RING],
  [L, MIDDLE],
  [L, INDEX],
  [L, INDEX],
  [R, INDEX],
  [R, INDEX],
  [R, MIDDLE],
  [R, RING],
  [R, PINKY],
  [R, PINKY],
  [R, PINKY],
  [R, PINKY],
];

const ROW_WIDTH_UNITS = 15;

const ROWS: readonly (readonly KeySpec[])[] = [
  FUNCTION_LABELS.map((label, i): KeySpec => {
    const [hand, finger] = FUNCTION_FINGERS[i]!;
    return [
      label.toLowerCase(),
      label,
      "",
      ROW_WIDTH_UNITS / FUNCTION_LABELS.length,
      hand,
      finger,
    ];
  }),
  [
    ["backquote", "`", "~", 1, L, PINKY],
    ["1", "1", "!", 1, L, PINKY],
    ["2", "2", "@", 1, L, RING],
    ["3", "3", "#", 1, L, MIDDLE],
    ["4", "4", "$", 1, L, INDEX],
    ["5", "5", "%", 1, L, INDEX],
    ["6", "6", "^", 1, R, INDEX],
    ["7", "7", "&", 1, R, INDEX],
    ["8", "8", "*", 1, R, MIDDLE],
    ["9", "9", "(", 1, R, RING],
    ["0", "0", ")", 1, R, PINKY],
    ["minus", "-", "_", 1, R, PINKY],
    ["equal", "=", "+", 1, R, PINKY],
    ["backspace", "⌫", "", 2, R, PINKY],
  ],
  [
    ["tab", "tab", "", 1.5, L, PINKY],
    ["q", "Q", "", 1, L, PINKY],
    ["w", "W", "", 1, L, RING],
    ["e", "E", "", 1, L, MIDDLE],
    ["r", "R", "", 1, L, INDEX],
    ["t", "T", "", 1, L, INDEX],
    ["y", "Y", "", 1, R, INDEX],
    ["u", "U", "", 1, R, INDEX],
    ["i", "I", "", 1, R, MIDDLE],
    ["o", "O", "", 1, R, RING],
    ["p", "P", "", 1, R, PINKY],
    ["bracketLeft", "[", "{", 1, R, PINKY],
    ["bracketRight", "]", "}", 1, R, PINKY],
    ["backslash", "\\", "|", 1.5, R, PINKY],
  ],
  [
    ["caps", "caps", "", 1.75, L, PINKY],
    ["a", "A", "", 1, L, PINKY],
    ["s", "S", "", 1, L, RING],
    ["d", "D", "", 1, L, MIDDLE],
    ["f", "F", "", 1, L, INDEX],
    ["g", "G", "", 1, L, INDEX],
    ["h", "H", "", 1, R, INDEX],
    ["j", "J", "", 1, R, INDEX],
    ["k", "K", "", 1, R, MIDDLE],
    ["l", "L", "", 1, R, RING],
    ["semicolon", ";", ":", 1, R, PINKY],
    ["quote", "'", '"', 1, R, PINKY],
    ["enter", "⏎", "", 2.25, R, PINKY],
  ],
  [
    ["shiftLeft", "⇧", "", 2.25, L, PINKY],
    ["z", "Z", "", 1, L, PINKY],
    ["x", "X", "", 1, L, RING],
    ["c", "C", "", 1, L, MIDDLE],
    ["v", "V", "", 1, L, INDEX],
    ["b", "B", "", 1, L, INDEX],
    ["n", "N", "", 1, R, INDEX],
    ["m", "M", "", 1, R, INDEX],
    ["comma", ",", "<", 1, R, MIDDLE],
    ["period", ".", ">", 1, R, RING],
    ["slash", "/", "?", 1, R, PINKY],
    ["shiftRight", "⇧", "", 2.75, R, PINKY],
  ],
  [
    ["ctrlLeft", "ctrl", "", 1.25, L, PINKY],
    ["optLeft", "opt", "", 1.25, L, PINKY],
    ["cmdLeft", "cmd", "", 1.25, L, THUMB],
    ["space", "", "", 6.25, R, THUMB],
    ["cmdRight", "cmd", "", 1.25, R, THUMB],
    ["optRight", "opt", "", 1.25, R, PINKY],
    ["fn", "fn", "", 1.25, R, PINKY],
    ["ctrlRight", "ctrl", "", 1.25, R, PINKY],
  ],
];

function buildKeys(): readonly KeyDef[] {
  const keys: KeyDef[] = [];
  const { pitch, gap, rowZ, functionRowDepth } = KEYBOARD;
  ROWS.forEach((row, rowIndex) => {
    let cursor = -ROW_WIDTH_UNITS / 2;
    const depthUnits = rowIndex === 0 ? functionRowDepth : 1;
    for (const [id, label, shiftLabel, units, hand, finger] of row) {
      keys.push({
        index: keys.length,
        id,
        label,
        shiftLabel,
        row: rowIndex,
        x: (cursor + units / 2) * pitch,
        z: rowZ[rowIndex]!,
        width: units * pitch - gap,
        depth: depthUnits * pitch - gap,
        hand,
        finger,
      });
      cursor += units;
    }
  });
  return keys;
}

export const KEYS: readonly KeyDef[] = buildKeys();
export const KEY_COUNT = KEYS.length;

const INDEX_BY_ID = new Map(KEYS.map((key) => [key.id, key.index]));

/** Index of a key by id; throws for unknown ids so typos fail in tests. */
export function keyIndex(id: string): number {
  const index = INDEX_BY_ID.get(id);
  if (index === undefined) throw new Error(`Unknown key id: ${id}`);
  return index;
}

export const SPACE_KEY = keyIndex("space");
export const ENTER_KEY = keyIndex("enter");
export const BACKSPACE_KEY = keyIndex("backspace");
export const SHIFT_LEFT_KEY = keyIndex("shiftLeft");
export const SHIFT_RIGHT_KEY = keyIndex("shiftRight");

const PRINTABLE = /^[\x21-\x7e]$/;
const LETTER = /^[a-z]$/;

function buildStrokes(): ReadonlyMap<string, KeyStroke> {
  const strokes = new Map<string, KeyStroke>();
  for (const key of KEYS) {
    if (key.row === 0 || !PRINTABLE.test(key.label)) continue;
    // The opposite hand holds shift, as touch typists do.
    const shiftKeyIndex = key.hand === LEFT ? SHIFT_RIGHT_KEY : SHIFT_LEFT_KEY;
    if (LETTER.test(key.id)) {
      strokes.set(key.id, { keyIndex: key.index, shiftKeyIndex: -1 });
      strokes.set(key.label, { keyIndex: key.index, shiftKeyIndex });
      continue;
    }
    strokes.set(key.label, { keyIndex: key.index, shiftKeyIndex: -1 });
    if (key.shiftLabel) {
      strokes.set(key.shiftLabel, { keyIndex: key.index, shiftKeyIndex });
    }
  }
  strokes.set(" ", { keyIndex: SPACE_KEY, shiftKeyIndex: -1 });
  strokes.set("\n", { keyIndex: ENTER_KEY, shiftKeyIndex: -1 });
  strokes.set("\t", { keyIndex: keyIndex("tab"), shiftKeyIndex: -1 });
  return strokes;
}

const STROKES = buildStrokes();

/** The key (and shift key, if any) that produces `char`, if it is typeable. */
export function strokeForChar(char: string): KeyStroke | undefined {
  return STROKES.get(char);
}

/** The unshifted character a key types, or "" for keys without one. */
export function charForKey(index: number): string {
  const key = KEYS[index];
  if (!key || key.row === 0) return "";
  if (key.index === SPACE_KEY) return " ";
  if (LETTER.test(key.id)) return key.id;
  return PRINTABLE.test(key.label) ? key.label : "";
}

/**
 * A letter key next to `index` in the same row, for planned typos. `side` is
 * -1 or 1; the other side is used when the first one is not a letter.
 */
export function neighbourLetterKey(index: number, side: -1 | 1): number {
  const isLetter = (key: KeyDef | undefined, row: number) =>
    key !== undefined && key.row === row && LETTER.test(key.id);
  const key = KEYS[index];
  if (!key) return -1;
  if (isLetter(KEYS[index + side], key.row)) return index + side;
  if (isLetter(KEYS[index - side], key.row)) return index - side;
  return -1;
}

/**
 * Home-row rest position of each finger, as [x, z] in keyboard-local metres:
 * FINGER_REST[hand][finger]. Fingers rest on A S D F and J K L ; and both
 * thumbs on the space bar.
 */
export const FINGER_REST: readonly (readonly (readonly [number, number])[])[] =
  (() => {
    const at = (id: string, dx = 0): readonly [number, number] => {
      const key = KEYS[keyIndex(id)]!;
      return [key.x + dx, key.z];
    };
    const space = KEYS[SPACE_KEY]!;
    const thumbZ = space.z - space.depth * 0.1;
    return [
      [[at("f")[0] + 0.022, thumbZ], at("f"), at("d"), at("s"), at("a")],
      [
        [at("j")[0] - 0.022, thumbZ],
        at("j"),
        at("k"),
        at("l"),
        at("semicolon"),
      ],
    ];
  })();

/** X of the midpoint between F and J: the body's centre line on the board. */
export const HOME_CENTER_X =
  (KEYS[keyIndex("f")]!.x + KEYS[keyIndex("j")]!.x) / 2;
