/**
 * The places' objects beside the road (spec 042 FR-003, FR-004): a pure re-dressing of today's
 * landscape (`scenery.ts`), read by no rule. Each countryside object stands in a slot of one of
 * three families (trees and rocks, roadside furniture, buildings); the place of a slot comes from
 * the place at the slot's centre (during a change, the old or the new one by an integer hash of
 * the seed, the slot and the side against the change's share, so the objects are exchanged one by
 * one). A countryside slot keeps its object as it is; any other place gives it at most one object
 * of its own, inside the family's band across the road and inside the slot's span along it:
 *
 * - furniture: 1.5 to 2.5 m beyond the barrier's outer face;
 * - trees and rocks: 2.6 to 24 m (the countryside's trees and rocks lie 3.3 to 15.1 m out);
 * - buildings: 25 to 60 m.
 *
 * The bands never meet across the road and the slots never meet along it, so no two footprints
 * overlap in any place or across a change; the window holds no more objects than the countryside's
 * (147, under spec 010's 160). Every place object's nearest part is at least 1.5 m beyond the outer
 * face, beyond the place a police officer's leap lands (spec 031), and the right side's objects
 * that reach the trap sign's band keep its clearance (spec 026). The coast's waterline is a pure
 * function of the seed and the distance (`shoreOffset`), so its land objects stay on the sand and
 * its boats on the sea; while the sea comes in or goes out, an object of another place that would
 * stand on the sand or in the water gives way to the coast's. Plain data, deterministic arithmetic
 * (`trig.ts`, never `Math.sin`).
 */
import { trapsBetween } from './police';
import { placeAt, shareOf, type Place, type PlaceAt } from './places';
import type { RoadLayout } from './road';
import {
  BARRIER_THICKNESS,
  SCENERY_WINDOW,
  TRAP_SIGN,
  landscapeBetween,
  trapSignOffset,
  type LandscapeItem,
  type LandscapeKind,
} from './scenery';
import { sin } from './trig';

/** The coast's objects (spec 042 slice 1); the desert's and the city's come with slice 2. */
export type PlaceKind =
  'palm' | 'umbrella' | 'kiosk' | 'boat' | 'beachHouse' | 'ropeFence' | 'duneBush';

export const PLACE_KINDS: readonly PlaceKind[] = Object.freeze([
  'palm',
  'umbrella',
  'kiosk',
  'boat',
  'beachHouse',
  'ropeFence',
  'duneBush',
]);

/** A landscape object of a place: the countryside's objects are `scenery.ts`'s items unchanged. */
export interface PlaceItem extends Omit<LandscapeItem, 'kind'> {
  readonly kind: LandscapeKind | PlaceKind;
  readonly place: Place;
}

/** The place at a road distance: the seed's, or one forced by the presentation. */
export type PlaceSource = (s: number) => PlaceAt;

/** The three families' bands, metres beyond the barrier's outer face (data-model.md). */
export const PLACE_BANDS = Object.freeze({
  furniture: Object.freeze({ min: 1.5, max: 2.5 }),
  tree: Object.freeze({ min: 2.6, max: 24 }),
  building: Object.freeze({ min: 25, max: 60 }),
});

/** The waterline: this far beyond the right barrier's outer face, wobbling by at most 1.7 m. */
export const SHORE_BEYOND = 8;
const SHORE_WOBBLE = Object.freeze({ long: 1.2, longLength: 31, short: 0.5, shortLength: 11.3 });
/** The sand reaches this far inland of the waterline (to the shoulder where that is nearer). */
export const BEACH_WIDTH = 13;
/** Land objects end this far inside the waterline; boats start this far beyond it. */
export const SHORE_LAND_GAP = 1.7;
export const SHORE_BOAT_GAP = 7;
/** The far boats, where the countryside's buildings stood, start this far beyond the waterline. */
const SHORE_FAR_BOATS = 24;

/** Sizes (metres) of the coast's objects. */
const SIZE = {
  umbrella: { width: 2, height: 2.4 },
  kiosk: { width: 2.4, height: 3.2 },
  // A boat takes a smaller scale where its slot has less room, down to the least one.
  boat: { along: 4.6, across: 1.5, height: 4.8, scale: [0.85, 1.2], least: 0.6 },
  ropeFence: { height: 0.9 },
  // A palm's crown is as wide as 0.78 of its height; below the least width there is no palm.
  palm: { height: [4.4, 5.8], spread: 0.78, least: 2.6 },
  duneBush: { height: [0.6, 1.1] },
} as const;

const PAIR = 12.5;
/** One of a pair's two halves, a tree's or a rock's own slot. */
const TREE_SLOT = PAIR / 2;
const FURNITURE_SLOT = 12.5;
const BUILDING_SLOT = 40;
/** Place objects stay this far inside their slot's span at each end. */
const SLOT_MARGIN = 0.5;
/** A palm's crown, wider than the tree it stands for, stays this far inside its half of the pair. */
const PALM_MARGIN = 0.05;
/** The land's palms: the share of the tree slots and of the rock slots that hold one. */
const LAND_PALMS = Object.freeze({ tree: 0.75, rock: 0.25 });
const TRAP_SIGN_CLEAR = 0.5;

const SALT = { pick: 0x1f83d9ab, roll: 0x5be0cd19, spot: 0x2b5ad5, shore: 0x9b05688c } as const;

type Family = 'tree' | 'furniture' | 'building';

/** The places' scenery hash: an unsigned 32-bit integer of the seed, an index, a side and a salt. */
function sceneryHash(seed: number, index: number, side: number, salt: number): number {
  let h =
    Math.imul(seed >>> 0, 0x9e3779b1) ^
    Math.imul(index | 0, 0x85ebca6b) ^
    (side > 0 ? 0 : 0x27d4eb2f) ^
    salt;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return (h ^ (h >>> 16)) >>> 0;
}

/** The same hash as a share in [0, 1). */
function share01(seed: number, index: number, side: number, salt: number): number {
  return sceneryHash(seed, index, side, salt) / 4294967296;
}

function familyOf(kind: LandscapeKind): Family {
  if (kind === 'tree' || kind === 'rock') return 'tree';
  return kind === 'building' ? 'building' : 'furniture';
}

/** The span along the road of the slot (the pair, for trees and rocks) an object stands in. */
function spanOf(family: Family, s: number): { index: number; start: number; length: number } {
  const length = family === 'tree' ? PAIR : family === 'furniture' ? FURNITURE_SLOT : BUILDING_SLOT;
  const index = Math.floor(s / length);
  return { index, start: index * length, length };
}

/** The place a slot shows: the place at its centre, or during a change the old or new by a hash. */
export function pickPlace(
  seed: number,
  family: Family,
  index: number,
  side: number,
  at: PlaceAt,
): Place {
  if (at.from === at.to) return at.from;
  const salt = SALT.pick + (family === 'tree' ? 0 : family === 'furniture' ? 1 : 2);
  return share01(seed, index, side, salt) < at.share ? at.to : at.from;
}

function outerFace(layout: RoadLayout): number {
  return layout.barrierOffset + BARRIER_THICKNESS;
}

/**
 * The waterline's distance from the centre line at road distance `s` (positive metres, on the
 * right): `SHORE_BEYOND` beyond the outer face with its wobble where the coast is whole, pushed far
 * out as the coast's share falls, so the sea slides in from the right during a change.
 */
export function shoreOffset(
  seed: number,
  layout: RoadLayout,
  s: number,
  source?: PlaceSource,
): number {
  const at = source ? source(s) : placeAt(seed, s);
  const phase = (sceneryHash(seed, 0, 1, SALT.shore) % 6283) / 1000;
  const wobble =
    SHORE_WOBBLE.long * sin(s / SHORE_WOBBLE.longLength + phase) +
    SHORE_WOBBLE.short * sin(s / SHORE_WOBBLE.shortLength);
  const away = 1 - shareOf(at, 'coast');
  return outerFace(layout) + SHORE_BEYOND + wobble + 105 * away * away + 12 * away;
}

/** A centre across the road for a footprint `width` wide between `low` and `high` (both > 0), or null. */
function across(low: number, high: number, width: number, roll: number): number | null {
  if (high - low < width) return null;
  return low + width / 2 + roll * (high - low - width);
}

/** The waterline along an object's footprint: its nearest and its farthest offset. */
interface Waterline {
  readonly near: number;
  readonly far: number;
}
/** On the left, and where the slot's place has no coast (the sea is then over 100 m out). */
const NO_WATER: Waterline = Object.freeze({
  near: Number.POSITIVE_INFINITY,
  far: Number.POSITIVE_INFINITY,
});

function waterlineBy(
  seed: number,
  layout: RoadLayout,
  item: LandscapeItem,
  at: PlaceAt,
  source: PlaceSource | undefined,
): Waterline {
  if (item.offset > 0 || (at.from !== 'coast' && at.to !== 'coast')) return NO_WATER;
  const a = shoreOffset(seed, layout, item.s - item.along / 2, source);
  const b = shoreOffset(seed, layout, item.s + item.along / 2, source);
  const c = shoreOffset(seed, layout, item.s, source);
  return { near: Math.min(a, b, c), far: Math.max(a, b, c) };
}

/** Whether `item` stands whole on the land inside the sand's inner edge. */
function inland(item: LandscapeItem, shore: Waterline): boolean {
  return Math.abs(item.offset) + item.across / 2 <= shore.near - BEACH_WIDTH;
}

/**
 * The object of a coast slot for the countryside `item` (null: nothing stands there): the land's
 * on the left, and on the right while the beach is still out of the slot's reach; else the beach's.
 */
function coastObject(
  seed: number,
  layout: RoadLayout,
  item: LandscapeItem,
  shore: Waterline,
): PlaceItem | null {
  const side = item.offset > 0 ? 1 : -1;
  const outer = outerFace(layout);
  const key = Math.floor(item.s * 16);
  const roll = share01(seed, key, side, SALT.roll);
  const spot = share01(seed, key, side, SALT.spot);
  const variant = sceneryHash(seed, key, side, SALT.pick);
  const base = { s: item.s, quarterTurns: item.quarterTurns, variant, place: 'coast' as const };
  const make = (
    kind: PlaceKind,
    offset: number,
    along: number,
    width: number,
    height: number,
  ): PlaceItem => ({
    ...base,
    kind,
    offset: side * offset,
    along,
    across: width,
    height,
  });
  const family = familyOf(item.kind);
  if (family === 'furniture') {
    if (item.kind === 'fence')
      return { ...item, kind: 'ropeFence', height: SIZE.ropeFence.height, variant, place: 'coast' };
    // The countryside's poles go on along the land.
    return item.kind === 'pole' && inland(item, shore) ? { ...item, place: 'coast' } : null;
  }
  const span = spanOf(family, item.s);
  /** A boat between `low` and `high` across, smaller where the slot's span has less room. */
  const boat = (low: number, high: number): PlaceItem | null => {
    const { along, across: beam, height, scale: scales, least } = SIZE.boat;
    const end = span.start + span.length;
    const free = 2 * (Math.min(item.s - span.start, end - item.s) - SLOT_MARGIN);
    const scale = Math.min(scales[0] + spot * (scales[1] - scales[0]), free / along);
    const centre = scale < least ? null : across(low, high, beam * scale, roll);
    return centre === null
      ? null
      : make('boat', centre, along * scale, beam * scale, height * scale);
  };
  if (family === 'building') {
    const low = outer + PLACE_BANDS.building.min;
    const high = outer + PLACE_BANDS.building.max;
    const sails =
      boat(Math.max(shore.far + SHORE_FAR_BOATS, low), high) ??
      boat(Math.max(shore.far + SHORE_BOAT_GAP, low), high);
    if (sails !== null || !inland(item, shore)) return sails;
    return make('beachHouse', Math.abs(item.offset), item.along, item.across, item.height);
  }
  const low = outer + PLACE_BANDS.tree.min;
  const high = outer + PLACE_BANDS.tree.max;
  /**
   * A palm between `from` and `to` across, at `centre` or anywhere there: its crown as wide as its
   * height asks where its half of the pair and the room across allow, else the whole palm smaller.
   */
  const palm = (from: number, to: number, centre?: number): PlaceItem | null => {
    const start = Math.floor(item.s / TREE_SLOT) * TREE_SLOT;
    const free = 2 * (Math.min(item.s - start, start + TREE_SLOT - item.s) - PALM_MARGIN);
    const tall = SIZE.palm.height[0] + spot * (SIZE.palm.height[1] - SIZE.palm.height[0]);
    const width = Math.min(tall * SIZE.palm.spread, free, to - from);
    if (width < SIZE.palm.least) return null;
    const stands =
      centre === undefined
        ? from + width / 2 + spot * (to - from - width)
        : Math.min(Math.max(centre, from + width / 2), to - width / 2);
    return make('palm', stands, width, width, width / SIZE.palm.spread);
  };
  const sandLow = Math.max(low, shore.far - BEACH_WIDTH);
  if (sandLow + SIZE.umbrella.width > high) {
    // The land: palms and dune bushes where the trees and rocks stood.
    if (roll < (item.kind === 'tree' ? LAND_PALMS.tree : LAND_PALMS.rock)) {
      const stands = palm(low, Math.min(high, shore.near - BEACH_WIDTH), Math.abs(item.offset));
      if (stands !== null) return stands;
    }
    const height =
      SIZE.duneBush.height[0] + spot * (SIZE.duneBush.height[1] - SIZE.duneBush.height[0]);
    return make('duneBush', Math.abs(item.offset), item.along, item.across, height);
  }
  // The beach: the sand up to the waterline, the boats beyond it.
  const sandHigh = Math.min(shore.near - SHORE_LAND_GAP, high);
  const stand = (kind: 'umbrella' | 'kiosk'): PlaceItem | null => {
    const { width, height } = SIZE[kind];
    const centre = across(sandLow, sandHigh, width, spot);
    return centre === null ? null : make(kind, centre, width, width, height);
  };
  if (item.kind === 'rock') {
    if (roll < 0.4) return boat(shore.far + SHORE_BOAT_GAP, high) ?? stand('umbrella');
    return roll < 0.7 ? stand('umbrella') : null;
  }
  if (roll < 0.4) return palm(sandLow, sandHigh) ?? stand('umbrella');
  return (roll < 0.9 ? null : stand('kiosk')) ?? stand('umbrella');
}

/** The trap signs (spec 026) whose room a right-side object reaching their band must keep. */
function signsNear(seed: number, from: number, to: number): number[] {
  return trapsBetween(seed, from - 400, to + 400)
    .map((trap) => trap.signPlace)
    .filter((s) => s >= from - FURNITURE_SLOT && s < to + FURNITURE_SLOT);
}

/** Whether a right-side place object meets a trap sign's room. */
function meetsSign(item: PlaceItem, layout: RoadLayout, signs: readonly number[]): boolean {
  if (item.offset >= 0 || signs.length === 0) return false;
  const signNear = -trapSignOffset(layout) + TRAP_SIGN.across / 2;
  if (-item.offset - item.across / 2 >= signNear) return false;
  return signs.some(
    (s) => Math.abs(item.s - s) < (item.along + TRAP_SIGN.along) / 2 + TRAP_SIGN_CLEAR,
  );
}

/** The place object standing for the countryside `item`, or null. */
function redress(
  seed: number,
  layout: RoadLayout,
  item: LandscapeItem,
  source: PlaceSource | undefined,
): PlaceItem | null {
  if (item.trapDay !== undefined) return { ...item, place: 'country' };
  const family = familyOf(item.kind);
  const span = spanOf(family, item.s);
  const side = item.offset > 0 ? 1 : -1;
  const centre = span.start + span.length / 2;
  const at = source ? source(centre) : placeAt(seed, centre);
  const shore = waterlineBy(seed, layout, item, at, source);
  const picked = pickPlace(seed, family, span.index, side, at);
  // On the right, what would stand on the sand or in the sea gives way to the coast's.
  const place = inland(item, shore) ? picked : 'coast';
  if (place === 'coast') return coastObject(seed, layout, item, shore);
  // The desert and the city are dressed in slice 2; until then they keep the countryside's objects.
  return { ...item, place: place === 'country' ? 'country' : place };
}

/**
 * The landscape objects of every place whose centre lies in `[from, to)`, sorted by `s` (see
 * `landscapeBetween` for `kinds` and `traps`); `source` forces the places (the presentation's
 * `?place=` and the title screen), the seed's by default.
 */
export function placeLandscapeBetween(
  seed: number,
  layout: RoadLayout,
  from: number,
  to: number,
  kinds: 'all' | 'near' | 'buildings' = 'all',
  traps = false,
  source?: PlaceSource,
): PlaceItem[] {
  const signs = traps ? signsNear(seed, from, to) : [];
  const out: PlaceItem[] = [];
  for (const item of landscapeBetween(seed, layout, from, to, kinds, traps)) {
    const dressed = redress(seed, layout, item, source);
    if (dressed === null) continue;
    if (dressed.place !== 'country' && meetsSign(dressed, layout, signs)) continue;
    out.push(dressed);
  }
  return out;
}

/** The objects drawn around the car at road distance `anchor` (`SCENERY_WINDOW`). */
export function placeLandscapeWindow(
  seed: number,
  layout: RoadLayout,
  anchor: number,
  traps = false,
  source?: PlaceSource,
): PlaceItem[] {
  const from = anchor - SCENERY_WINDOW.behind;
  return [
    ...placeLandscapeBetween(
      seed,
      layout,
      from,
      anchor + SCENERY_WINDOW.ahead,
      'near',
      traps,
      source,
    ),
    ...placeLandscapeBetween(
      seed,
      layout,
      from,
      anchor + SCENERY_WINDOW.buildingsAhead,
      'buildings',
      false,
      source,
    ),
  ].sort((a, b) => a.s - b.s || a.offset - b.offset);
}

/** The most objects of each place kind a window can hold: the families' capacities they come from. */
export const PLACE_CAPACITY: Readonly<Record<PlaceKind, number>> = Object.freeze({
  palm: 48,
  umbrella: 48,
  kiosk: 24,
  boat: 34,
  beachHouse: 10,
  ropeFence: 44,
  duneBush: 48,
});
