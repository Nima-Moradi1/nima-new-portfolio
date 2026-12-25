/**
 * How far a key is pressed, for the cap that sinks AND for the fingertip
 * that pushes it.
 *
 * The typing state carries three moving keys (`presses`: the key struck
 * last, the key about to be struck, the shift key). Both the keyboard and
 * the arms turn those into a 0..1 press through the functions below, so a
 * cap and the pad on it are, by construction, the same number.
 */

import { KEYBOARD } from "./layout";
import { smoothstep } from "./math";
import type { TypingState } from "./typing-script";

/** Indices into `TypingState.presses`. */
export const DOWN_SLOT = 0;
export const RISING_SLOT = 1;
export const SHIFT_SLOT = 2;

/**
 * The shift envelope starts well before the strike, because the little
 * finger has to travel to the key first. It spends this share of the
 * envelope reaching; the key only goes down over the rest.
 */
export const SHIFT_REACH = 0.45;

/** 0..1 press of the key held in `slot`; 0 for an empty slot. */
export function slotPress(state: TypingState, slot: number): number {
  const press = state.presses[slot];
  if (!press || press.keyIndex < 0) return 0;
  return slot === SHIFT_SLOT
    ? smoothstep(SHIFT_REACH, 1, press.envelope)
    : press.envelope;
}

/** 0..1 press of key `keyIndex`: the deepest of the slots that hold it. */
export function keyPress(state: TypingState, keyIndex: number): number {
  let deepest = 0;
  for (let slot = 0; slot < state.presses.length; slot++) {
    if (state.presses[slot]!.keyIndex !== keyIndex) continue;
    const press = slotPress(state, slot);
    if (press > deepest) deepest = press;
  }
  return deepest;
}

/** Metres key `keyIndex` is sunk below its resting height. */
export function keyDepth(state: TypingState, keyIndex: number): number {
  return keyPress(state, keyIndex) * KEYBOARD.keyTravel;
}
