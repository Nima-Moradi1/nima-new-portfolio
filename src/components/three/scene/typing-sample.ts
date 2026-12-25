/**
 * Sampling side of the typing illusion: pure functions of script time.
 *
 * `sampleTyping` fills a preallocated `TypingState` for any moment of the
 * timeline built by typing-script.ts. It allocates nothing, so the ticker can
 * call it every frame.
 */

import { KEYS, LEFT, PINKY } from "./key-layout";
import { smoothstep, wrap } from "./math";
import {
  ATTACK_SECONDS,
  RELEASE_SECONDS,
  SCROLL_SECONDS,
  type KeyPress,
  type SnippetTrack,
  type TypingScript,
  type TypingState,
} from "./typing-script";

function emptyPress(): KeyPress {
  return { keyIndex: -1, hand: LEFT, finger: PINKY, envelope: 0 };
}

/** Allocate a state object once; `sampleTyping` then mutates it in place. */
export function createTypingState(): TypingState {
  const down = emptyPress();
  const rising = emptyPress();
  const shift = emptyPress();
  return {
    time: 0,
    loop: 0,
    snippetIndex: 0,
    phase: "typing",
    phaseProgress: 0,
    charCount: 0,
    typo: "",
    cursorRow: 0,
    cursorCol: 0,
    scrollOffset: 0,
    revision: 0,
    down,
    rising,
    shift,
    presses: [down, rising, shift],
    secondsToNext: Infinity,
    secondsSinceLast: Infinity,
    resting: true,
  };
}

function setPress(press: KeyPress, keyIndex: number, envelope: number) {
  press.keyIndex = keyIndex;
  press.envelope = envelope;
  if (keyIndex < 0) return;
  const key = KEYS[keyIndex]!;
  press.hand = key.hand;
  press.finger = key.finger;
}

/** Shift goes down before the strike and lets go shortly after it. */
function shiftEnvelope(time: number, strike: number): number {
  return Math.min(
    smoothstep(strike - 0.17, strike - 0.07, time),
    1 - smoothstep(strike + 0.03, strike + 0.12, time),
  );
}

function trackAt(script: TypingScript, localTime: number): SnippetTrack {
  for (const track of script.tracks) {
    if (localTime < track.end) return track;
  }
  return script.tracks[script.tracks.length - 1]!;
}

/** Index of the last stroke of `track` struck at or before `time`, or -1. */
function lastStrokeAt(
  script: TypingScript,
  track: SnippetTrack,
  time: number,
): number {
  let low = track.firstStroke;
  let high = track.strokeEnd - 1;
  let found = -1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    if (script.strokes[middle]!.time <= time) {
      found = middle;
      low = middle + 1;
    } else {
      high = middle - 1;
    }
  }
  return found;
}

/**
 * Sample the script at `time` (seconds, any value: it loops) into `out`.
 * Pure with respect to `time`, allocation-free, O(log strokes).
 */
export function sampleTyping(
  script: TypingScript,
  time: number,
  out: TypingState,
): TypingState {
  const local = wrap(time, script.duration);
  const loop = Math.floor(time / script.duration);
  const track = trackAt(script, local);
  const previousIndex = lastStrokeAt(script, track, local);
  const previous = previousIndex >= 0 ? script.strokes[previousIndex] : undefined;
  const nextIndex =
    previousIndex >= 0 ? previousIndex + 1 : track.firstStroke;
  const next = nextIndex < track.strokeEnd ? script.strokes[nextIndex] : undefined;

  out.time = time;
  out.loop = loop;
  out.snippetIndex = track.snippetIndex;
  if (local < track.typingEnd) {
    out.phase = "typing";
    out.phaseProgress = (local - track.start) / (track.typingEnd - track.start);
  } else if (local < track.holdEnd) {
    out.phase = "hold";
    out.phaseProgress = (local - track.typingEnd) / (track.holdEnd - track.typingEnd);
  } else {
    out.phase = "transition";
    out.phaseProgress = (local - track.holdEnd) / (track.end - track.holdEnd);
  }

  out.charCount = previous ? previous.charCount : 0;
  out.typo = previous ? previous.typo : "";
  out.cursorRow = track.rows[out.charCount]!;
  out.cursorCol = track.cols[out.charCount]! + out.typo.length;
  out.scrollOffset = previous
    ? previous.scrollFrom +
      (previous.scrollTo - previous.scrollFrom) *
        smoothstep(0, SCROLL_SECONDS, local - previous.scrollTime)
    : 0;
  out.revision =
    loop * (script.strokes.length + script.tracks.length + 1) +
    nextIndex +
    track.snippetIndex;

  out.secondsSinceLast = previous ? local - previous.time : Infinity;
  out.secondsToNext = next ? next.time - local : Infinity;
  setPress(
    out.down,
    previous ? previous.keyIndex : -1,
    previous ? 1 - smoothstep(0, RELEASE_SECONDS, out.secondsSinceLast) : 0,
  );
  setPress(
    out.rising,
    next ? next.keyIndex : -1,
    next ? smoothstep(next.time - ATTACK_SECONDS, next.time, local) : 0,
  );

  const previousShift =
    previous && previous.shiftKeyIndex >= 0
      ? shiftEnvelope(local, previous.time)
      : 0;
  const nextShift =
    next && next.shiftKeyIndex >= 0 ? shiftEnvelope(local, next.time) : 0;
  if (nextShift > previousShift) {
    setPress(out.shift, next!.shiftKeyIndex, nextShift);
  } else if (previousShift > 0) {
    setPress(out.shift, previous!.shiftKeyIndex, previousShift);
  } else {
    setPress(out.shift, -1, 0);
  }

  out.resting =
    out.phase !== "typing" ||
    (out.secondsToNext > 0.9 && out.secondsSinceLast > 0.45);
  return out;
}

/** Start time of a snippet inside one loop. */
export function snippetStartTime(script: TypingScript, snippetIndex: number) {
  const index = wrap(snippetIndex, script.tracks.length);
  return script.tracks[index]!.start;
}

/**
 * The time at which the snippet after the one playing at `time` starts,
 * keeping the loop count, so a click on the monitor can skip ahead.
 */
export function nextSnippetTime(script: TypingScript, time: number): number {
  const loopStart = Math.floor(time / script.duration) * script.duration;
  const track = trackAt(script, wrap(time, script.duration));
  return loopStart + track.end;
}

/**
 * A moment where snippet `snippetIndex` is complete and the hands rest: the
 * frame shown under reduced motion and captured for the stills.
 */
export function settledTime(script: TypingScript, snippetIndex = 0): number {
  const index = wrap(snippetIndex, script.tracks.length);
  return script.tracks[index]!.typingEnd + 1;
}

/**
 * Where the live clock starts: a few lines into the first snippet, so the
 * screen is never empty when the scene appears.
 */
export function openingTime(script: TypingScript, lines = 5): number {
  const track = script.tracks[0]!;
  for (let i = track.firstStroke; i < track.strokeEnd; i++) {
    const stroke = script.strokes[i]!;
    if (track.rows[stroke.charCount]! >= lines) return stroke.time + 0.02;
  }
  return track.start;
}
