/**
 * Deterministic sine and cosine for the game rules. `Math.sin` and `Math.cos` are approximated
 * differently by each JavaScript engine; these use only `+ − × /` and `Math.round`, which IEEE 754
 * specifies exactly, so every browser gets the same bits. Error under 1e-9.
 */

const PI = 3.141592653589793;
const HALF_PI = PI / 2;
const TWO_PI = 2 * PI;

// Taylor coefficients of sin up to x¹³.
const S3 = -1 / 6;
const S5 = 1 / 120;
const S7 = -1 / 5040;
const S9 = 1 / 362880;
const S11 = -1 / 39916800;
const S13 = 1 / 6227020800;

/** Sine of a non-negative angle (or −0). */
function sinOfNonNegative(x: number): number {
  // Reduce by whole turns into [−π, π], then fold into [−π/2, π/2] with sin(π − r) = sin r.
  let r = x - Math.round(x / TWO_PI) * TWO_PI;
  if (r > HALF_PI) r = PI - r;
  else if (r < -HALF_PI) r = -PI - r;
  const r2 = r * r;
  return r * (1 + r2 * (S3 + r2 * (S5 + r2 * (S7 + r2 * (S9 + r2 * (S11 + r2 * S13))))));
}

/** Sine of `x` radians; odd exactly: `sin(−x) === −sin(x)`. */
export function sin(x: number): number {
  if (x === 0) return x; // keeps the sign of zero
  return x < 0 ? -sinOfNonNegative(-x) : sinOfNonNegative(x);
}

/** Cosine of `x` radians; even exactly: `cos(−x) === cos(x)`. */
export function cos(x: number): number {
  return sinOfNonNegative((x < 0 ? -x : x) + HALF_PI);
}
