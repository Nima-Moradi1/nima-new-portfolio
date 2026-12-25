/**
 * Shape-preserving cubic interpolation and the few scalar helpers the
 * character's sculpting functions share. Pure: no three.js, no allocation
 * after a curve has been created.
 */

export type Curve = (x: number) => number;

/**
 * A monotone cubic (Fritsch-Carlson) through the knots `(xs[i], ys[i])`.
 * Unlike a Catmull-Rom spline it never overshoots a knot, so a hand-typed
 * outline (a jaw width, a hairline) comes out exactly as written.
 *
 * @param flatEnds  Zero slope at both ends, for outlines that close on a pole.
 */
export function createCurve(
  xs: readonly number[],
  ys: readonly number[],
  flatEnds = false,
): Curve {
  const count = xs.length;
  if (count < 2 || ys.length !== count) {
    throw new Error("A curve needs matching knots, at least two");
  }
  const secants = new Float64Array(count - 1);
  const slopes = new Float64Array(count);
  for (let i = 0; i < count - 1; i++) {
    secants[i] = (ys[i + 1]! - ys[i]!) / (xs[i + 1]! - xs[i]!);
  }
  for (let i = 1; i < count - 1; i++) {
    const before = secants[i - 1]!;
    const after = secants[i]!;
    if (before * after <= 0) continue;
    const h0 = xs[i]! - xs[i - 1]!;
    const h1 = xs[i + 1]! - xs[i]!;
    const w0 = 2 * h1 + h0;
    const w1 = h1 + 2 * h0;
    slopes[i] = (w0 + w1) / (w0 / before + w1 / after);
  }
  if (!flatEnds) {
    slopes[0] = secants[0]!;
    slopes[count - 1] = secants[count - 2]!;
  }

  return (x) => {
    if (x <= xs[0]!) return ys[0]!;
    if (x >= xs[count - 1]!) return ys[count - 1]!;
    let low = 0;
    let high = count - 1;
    while (high - low > 1) {
      const middle = (low + high) >> 1;
      if (xs[middle]! <= x) low = middle;
      else high = middle;
    }
    const span = xs[high]! - xs[low]!;
    const u = (x - xs[low]!) / span;
    const u2 = u * u;
    const u3 = u2 * u;
    return (
      (2 * u3 - 3 * u2 + 1) * ys[low]! +
      (u3 - 2 * u2 + u) * span * slopes[low]! +
      (-2 * u3 + 3 * u2) * ys[high]! +
      (u3 - u2) * span * slopes[high]!
    );
  };
}

/** A bell of height 1 at `distance` 0 and standard deviation `sigma`. */
export function bell(distance: number, sigma: number): number {
  const u = distance / sigma;
  return Math.exp(-0.5 * u * u);
}

/**
 * Cheap deterministic value noise in -1..1 for breaking up surfaces that
 * would otherwise look moulded (a beard, a sock). Not for anything visible
 * as a pattern.
 */
export function grain(x: number, y: number, z: number): number {
  const value = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453;
  return (value - Math.floor(value)) * 2 - 1;
}
