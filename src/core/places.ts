/**
 * The four places the road crosses (spec 042 FR-001): the countryside, the coast, the desert and
 * the city, a pure function of the seed and the road distance only, read by no rule (no field of
 * `RaceState`). The road is cut into slots of `PLACE_SLOT` metres: slot 0 is always the
 * countryside; the border into slot k (k ≥ 1) is k × 1 800 m moved by a whole number of metres
 * from −250 to +250 drawn from the seed and k, and the change runs over the `PLACE_CHANGE` metres
 * after it, eased so it starts and ends smoothly. The slots form groups of four, each holding every
 * place once; group 0 starts with the countryside and no group starts with the place the group
 * before ended on.
 *
 * Every group's last place is drawn from its own hash first, so a group's order needs only its own
 * hashes and the last place of the group before: any distance costs the same few hashes, with no
 * walk back to the start. The hash has its own salts, so the places consume nothing of the road's,
 * the traffic's, the weather's or the landscape's streams. Integer borders, `+ − × ÷` only.
 */

export type Place = 'country' | 'coast' | 'desert' | 'city';

export const PLACES: readonly Place[] = Object.freeze(['country', 'coast', 'desert', 'city']);

/** Mean length of a slot, metres. */
export const PLACE_SLOT = 1800;
/** How far a border may move either way, whole metres. */
export const PLACE_JITTER = 250;
/** The length of a change, metres. */
export const PLACE_CHANGE = 300;
/** Slots in a group (each place once). */
const GROUP = 4;

/** Used by no other stream of this hash (the weather's days and the speed trap share its formula). */
const SALT = { border: 0x6a09e667, last: 0x13198a2e, first: 0xa54ff53a, middle: 0x510e527f };

/** The places' own integer hash of the seed, an index and a salt (`Math.imul` only). */
function placeHash(seed: number, index: number, salt: number): number {
  let h = Math.imul(seed >>> 0, 0x9e3779b1) ^ Math.imul(index | 0, 0x85ebca6b) ^ salt;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return (h ^ (h >>> 16)) >>> 0;
}

/** Where the change into slot `k` starts (k ≥ 1): a whole number of metres. Slot 0 starts at 0. */
export function borderOf(seed: number, k: number): number {
  if (k <= 0) return 0;
  return k * PLACE_SLOT + (placeHash(seed, k, SALT.border) % (2 * PLACE_JITTER + 1)) - PLACE_JITTER;
}

/** The last place of group `b`: never the countryside in group 0, which starts with it. */
function lastOf(seed: number, b: number): Place {
  const h = placeHash(seed, b, SALT.last);
  return b === 0 ? PLACES[1 + (h % 3)]! : PLACES[h % 4]!;
}

/** The four places of group `b`, in order. */
export function groupOrder(seed: number, b: number): readonly Place[] {
  const last = lastOf(seed, b);
  let first: Place;
  if (b === 0) first = 'country';
  else {
    const before = lastOf(seed, b - 1);
    const choices = PLACES.filter((p) => p !== before && p !== last);
    first = choices[placeHash(seed, b, SALT.first) % choices.length]!;
  }
  const middle = PLACES.filter((p) => p !== first && p !== last);
  const swap = (placeHash(seed, b, SALT.middle) & 1) === 1;
  return swap ? [first, middle[1]!, middle[0]!, last] : [first, middle[0]!, middle[1]!, last];
}

/** The place of slot `k` (slot 0 and anything before it: the countryside). */
export function placeOfSlot(seed: number, k: number): Place {
  if (k <= 0) return 'country';
  return groupOrder(seed, Math.floor(k / GROUP))[k % GROUP]!;
}

/** The place at a road distance (data-model.md `Place.PlaceAt`). */
export interface PlaceAt {
  /** The place being left, or the place itself outside a change. */
  readonly from: Place;
  /** The place being entered, or the place itself outside a change. */
  readonly to: Place;
  /** The eased share of `to`, 0 to 1; 0 outside a change. */
  readonly share: number;
  /** The slot holding the distance. */
  readonly slot: number;
  /** Where the slot's change starts and ends (0 and 0 for slot 0). */
  readonly changeStart: number;
  readonly changeEnd: number;
  /** Where the next change starts. */
  readonly nextChange: number;
}

/** The slot holding road distance `s`: two candidates at most. */
export function slotAt(seed: number, s: number): number {
  const k = Math.floor((s + PLACE_JITTER) / PLACE_SLOT);
  if (k <= 0) return 0;
  return borderOf(seed, k) <= s ? k : k - 1;
}

/** The place at road distance `s` of the seed's road. */
export function placeAt(seed: number, s: number): PlaceAt {
  const slot = slotAt(seed, s);
  const nextChange = borderOf(seed, slot + 1);
  const place = placeOfSlot(seed, slot);
  if (slot === 0) {
    return { from: place, to: place, share: 0, slot, changeStart: 0, changeEnd: 0, nextChange };
  }
  const changeStart = borderOf(seed, slot);
  const changeEnd = changeStart + PLACE_CHANGE;
  if (s >= changeEnd) {
    return { from: place, to: place, share: 0, slot, changeStart, changeEnd, nextChange };
  }
  const u = (s - changeStart) / PLACE_CHANGE;
  const share = u * u * (3 - 2 * u);
  const from = placeOfSlot(seed, slot - 1);
  return { from, to: place, share, slot, changeStart, changeEnd, nextChange };
}

/** A place on its own, everywhere (`?place=`, the title drive): no change. */
export function placeEverywhere(place: Place, slot = 0): PlaceAt {
  return {
    from: place,
    to: place,
    share: 0,
    slot,
    changeStart: 0,
    changeEnd: 0,
    nextChange: Number.POSITIVE_INFINITY,
  };
}

/** The place the car is in: the old one until the change is half done (FR-001's "entered"). */
export function placeNow(at: PlaceAt): Place {
  return at.share < 0.5 ? at.from : at.to;
}

/** How much of `place` there is at `at`, 0 to 1. */
export function shareOf(at: PlaceAt, place: Place): number {
  return (at.from === place ? 1 - at.share : 0) + (at.to === place ? at.share : 0);
}

export function isPlace(value: unknown): value is Place {
  return typeof value === 'string' && (PLACES as readonly string[]).includes(value);
}
