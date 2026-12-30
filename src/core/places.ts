/** Prototype: the places the road crosses, from the seed and the road distance only. */
export type Place = 'country' | 'coast' | 'desert' | 'city';
export const PLACES: readonly Place[] = ['country', 'coast', 'desert', 'city'];
/** Mean length of a place, how far its border may move, and the length of the change, metres. */
export const PLACE_LENGTH = 1800;
const JITTER = 250;
export const PLACE_CHANGE = 300;

export interface PlaceAt {
  readonly from: Place;
  readonly to: Place;
  /** 0 before the change, 1 once it is complete (already eased). */
  readonly t: number;
}

function mix(seed: number, n: number, salt: number): number {
  let h = Math.imul(seed >>> 0, 0x9e3779b1) ^ Math.imul(n | 0, 0x85ebca6b) ^ salt;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return (h ^ (h >>> 16)) >>> 0;
}

let forced: Place | null = null;
export function forcePlace(place: string | null): void {
  forced = (PLACES as readonly string[]).includes(place ?? '') ? (place as Place) : null;
}

/** The four places of block `block` in order: a shuffle that never repeats the last of the block before. */
function order(seed: number, block: number): Place[] {
  const list: Place[] = [...PLACES];
  const from = block === 0 ? 1 : 0;
  for (let i = 3; i > from; i--) {
    const j = from + (mix(seed, block * 8 + i, 0x1b873593) % (i + 1 - from));
    const a = list[i]!;
    list[i] = list[j]!;
    list[j] = a;
  }
  if (block > 0) {
    const before = order(seed, block - 1)[3]!;
    if (list[0] === before) {
      const a = list[0]!;
      list[0] = list[1]!;
      list[1] = a;
    }
  }
  return list;
}

export function placeOfSlot(seed: number, slot: number): Place {
  if (slot <= 0) return 'country';
  return order(seed, Math.floor(slot / 4))[slot % 4]!;
}

/** Where slot `slot` begins to change into the next one. */
export function placeEnd(seed: number, slot: number): number {
  return (
    (slot + 1) * PLACE_LENGTH + ((mix(seed, slot, 0x52dce729) % 1001) / 1000 - 0.5) * 2 * JITTER
  );
}

export function placeAt(seed: number, s: number): PlaceAt {
  if (forced) return { from: forced, to: forced, t: 0 };
  let slot = Math.max(0, Math.floor((s - JITTER - PLACE_CHANGE) / PLACE_LENGTH));
  while (s >= placeEnd(seed, slot) + PLACE_CHANGE) slot++;
  const from = placeOfSlot(seed, slot);
  const u = (s - placeEnd(seed, slot)) / PLACE_CHANGE;
  if (u <= 0) return { from, to: from, t: 0 };
  return { from, to: placeOfSlot(seed, slot + 1), t: u * u * (3 - 2 * u) };
}

/** How much of `place` there is at `s`, 0 to 1. */
export function shareOf(at: PlaceAt, place: Place): number {
  return (at.from === place ? 1 - at.t : 0) + (at.to === place ? at.t : 0);
}
