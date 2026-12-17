/**
 * Fitting the traffic's models to the rules' footprints: pure numbers, without Three.js, so unit
 * tests check that the drawn length is the rule length (FR-007). Presentation only.
 */

export interface ModelSize {
  /** Across, metres (the model's x). */
  readonly width: number;
  /** Along, metres (the model's z, the way it faces). */
  readonly length: number;
}

/** Scale per axis: x to the width, z to the length, y with the x factor. */
export function footprintScale(
  model: ModelSize,
  rule: ModelSize,
): { readonly x: number; readonly y: number; readonly z: number } {
  const x = rule.width / model.width;
  return { x, y: x, z: rule.length / model.length };
}

/** Which of `count` models a vehicle shows: an integer hash of its id (negative ids too). */
export function modelIndex(id: number, count: number): number {
  let h = Math.imul(id | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h ^= h >>> 13;
  return (h >>> 0) % count;
}
