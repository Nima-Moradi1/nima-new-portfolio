/**
 * Small numeric helpers shared by the scene's pure modules and frame loops.
 * Nothing here allocates, so every function is safe to call per frame.
 */

export function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

export function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

export function lerp(from: number, to: number, amount: number): number {
  return from + (to - from) * amount;
}

/** Hermite step: 0 below `edge0`, 1 above `edge1`, smooth in between. */
export function smoothstep(edge0: number, edge1: number, value: number) {
  if (edge0 === edge1) return value < edge0 ? 0 : 1;
  const x = clamp01((value - edge0) / (edge1 - edge0));
  return x * x * (3 - 2 * x);
}

export function easeInOutCubic(value: number): number {
  const x = clamp01(value);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

/**
 * Frame-rate independent exponential approach. `lambda` is the speed in
 * 1/seconds: about 63% of the remaining distance is covered every 1/lambda s.
 */
export function damp(
  current: number,
  target: number,
  lambda: number,
  deltaSeconds: number,
): number {
  return lerp(current, target, 1 - Math.exp(-lambda * deltaSeconds));
}

/**
 * Positive modulo, so negative times still land inside one loop. A value
 * already inside [0, length) comes back bit for bit: adding `length` and
 * taking the remainder again would round it, and a strike sampled at its
 * own timestamp would land a hair before itself.
 */
export function wrap(value: number, length: number): number {
  const remainder = value % length;
  if (remainder >= 0) return remainder;
  const lifted = remainder + length;
  return lifted >= length ? 0 : lifted;
}

/**
 * Deterministic 32-bit PRNG (mulberry32). The typing cadence and the planned
 * typos must be identical on every visit, on the server and in tests.
 */
export function createRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
