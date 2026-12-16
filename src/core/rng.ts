/**
 * Seeded pseudo-random numbers for the game rules: the same seed gives the same sequence on every
 * browser, so a run can be replayed from its seed and inputs. The state is one unsigned 32-bit
 * integer, so it can live inside the serializable run state. Algorithm: mulberry32.
 */
export interface Rng {
  state: number;
}

export function createRng(seed: number): Rng {
  return { state: seed >>> 0 };
}

/** Next number in [0, 1). Advances `rng`. */
export function nextFloat(rng: Rng): number {
  rng.state = (rng.state + 0x6d2b79f5) >>> 0;
  let t = rng.state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Next integer in [0, maxExclusive). Advances `rng`. */
export function nextInt(rng: Rng, maxExclusive: number): number {
  return Math.floor(nextFloat(rng) * maxExclusive);
}
