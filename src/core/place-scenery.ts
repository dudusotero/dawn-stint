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

/** The coast's, the desert's and the city's objects (spec 042). */
export type PlaceKind = CoastKind | DesertKind | CityKind;
export type CoastKind =
  'palm' | 'umbrella' | 'kiosk' | 'boat' | 'beachHouse' | 'ropeFence' | 'duneBush';
export type DesertKind =
  | 'saguaro'
  | 'barrelCactus'
  | 'dryBush'
  | 'windPump'
  | 'redRock'
  | 'rockTower'
  | 'adobe'
  | 'wireFence';
export type CityKind =
  | 'shop'
  | 'flats'
  | 'office'
  | 'square'
  | 'cityTree'
  | 'streetLamp'
  | 'busStop'
  | 'bench'
  | 'hedge';

export const PLACE_KINDS: readonly PlaceKind[] = Object.freeze([
  'palm',
  'umbrella',
  'kiosk',
  'boat',
  'beachHouse',
  'ropeFence',
  'duneBush',
  'saguaro',
  'barrelCactus',
  'dryBush',
  'windPump',
  'redRock',
  'rockTower',
  'adobe',
  'wireFence',
  'shop',
  'flats',
  'office',
  'square',
  'cityTree',
  'streetLamp',
  'busStop',
  'bench',
  'hedge',
]);

/** The city's blocks: their walls take one of the city's colours (`variant`), the office its own. */
export const CITY_BLOCKS: readonly CityKind[] = Object.freeze(['shop', 'flats', 'office']);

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

/**
 * The desert's and the city's objects at their own sizes (the owner's decision on issue #171):
 * `width` across the road, `along` it, `height`; ranges are drawn from the slot's hash. The models
 * (`render/place-models/`) are built to the same proportions.
 */
export const PLACE_SIZES = Object.freeze({
  // A saguaro turns any way: its footprint is a square as wide as its arms, half its height.
  saguaro: { height: [3, 4.4], spread: 0.5 },
  barrelCactus: { width: 2, along: 1.8, height: 1.2 },
  dryBush: { width: 1.7, along: 1.7, height: 0.9 },
  windPump: { width: 3.4, along: 2.6, height: 5.8 },
  redRock: { width: [2.2, 2.8], height: [1.1, 1.5] },
  rockTower: { width: [2.2, 2.6], height: [3, 4] },
  // The building slots' large red rock.
  bigRock: { width: [5, 6.5], height: [3.4, 4] },
  adobe: { width: 6.2, along: 7.6, height: 4.6 },
  wireFence: { height: 1.1 },
  // The blocks: 8 m deep and 9 to 10 m along, at most 6 m tall with their roofs.
  block: { width: 8, along: [9, 10] },
  shop: { height: 5.6 },
  flats: { height: 6 },
  office: { height: 5.9 },
  square: { height: 3.8 },
  cityTree: { width: 2.1, along: 2.1, height: 3.7 },
  streetLamp: { width: 1, along: 0.5, height: 5.4 },
  busStop: { width: 1.6, along: 4, height: 2.55 },
  bench: { width: 0.62, along: 1.9, height: 0.95 },
  hedge: { width: 0.7, along: 4, height: 0.8 },
} as const);

/** The city's three rows of blocks, metres beyond the outer face (the owner's decision). */
export const CITY_ROWS = Object.freeze([
  Object.freeze({ min: 4.7, max: 12.7 }),
  Object.freeze({ min: 15.5, max: 23.5 }),
  Object.freeze({ min: 29.5, max: 37.5 }),
]);
/** The share of each row's blocks that is a small square with trees instead. */
const SQUARE_SHARE = Object.freeze([0.2, 1 / 3, 1 / 3]);
/** The city's furniture stands on the pavement up to this far beyond the outer face. */
export const CITY_PAVEMENT_REACH = 4;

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
/**
 * Everything a pair of the tree family can hold lies within this far beyond the outer face (the
 * countryside's trees and rocks reach 15.1 m, the city's first row 12.7 m).
 */
const CITY_PAIR_REACH = 16;
/** The third row: three blocks in each 40 m building slot, from 1.25 m into it. */
const THIRD_ROW_BLOCKS = 3;
const THIRD_ROW_START = (40 - 3 * 12.5) / 2;

const SALT = {
  pick: 0x1f83d9ab,
  roll: 0x5be0cd19,
  spot: 0x2b5ad5,
  shore: 0x9b05688c,
  row: 0x3c6ef372,
} as const;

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

/**
 * The place a slot shows: the place at its centre, or during a change the old or new by a hash. A
 * furniture slot is its tree pair's 12.5 m stretch and takes the pair's draw, so the city's
 * furniture finds the room of a city pair beside it (the owner's decision on issue #171).
 */
export function pickPlace(
  seed: number,
  family: Family,
  index: number,
  side: number,
  at: PlaceAt,
): Place {
  if (at.from === at.to) return at.from;
  const salt = SALT.pick + (family === 'building' ? 2 : 0);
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

/** The waterline is read at this many points along a footprint, its ends included. */
const SHORE_SAMPLES = 9;
/** And kept this much farther, for the curve between the points (at most 0.6 m per metre). */
const SHORE_SAFETY = 0.08;

/** The waterline along a footprint `along` long at road distance `s` on the right. */
function waterlineAt(
  seed: number,
  layout: RoadLayout,
  s: number,
  along: number,
  source: PlaceSource | undefined,
): Waterline {
  let near = Number.POSITIVE_INFINITY;
  let far = Number.NEGATIVE_INFINITY;
  for (let i = 0; i < SHORE_SAMPLES; i++) {
    const shore = shoreOffset(
      seed,
      layout,
      s - along / 2 + (along * i) / (SHORE_SAMPLES - 1),
      source,
    );
    near = Math.min(near, shore);
    far = Math.max(far, shore);
  }
  return { near: near - SHORE_SAFETY, far: far + SHORE_SAFETY };
}

/** Whether `at` has no coast in it. */
function noCoast(at: PlaceAt): boolean {
  return at.from !== 'coast' && at.to !== 'coast';
}

/**
 * The waterline along an object's footprint on the right; none on the left, nor where neither end
 * of the footprint has any coast (a change is 300 m long and a place at least 1 300 m, so then no
 * point between has any: the sea is over 100 m out).
 */
function waterlineBy(
  seed: number,
  layout: RoadLayout,
  item: { readonly s: number; readonly offset: number; readonly along: number },
  source: PlaceSource | undefined,
): Waterline {
  if (item.offset > 0) return NO_WATER;
  const place = (s: number): PlaceAt => (source ? source(s) : placeAt(seed, s));
  if (noCoast(place(item.s - item.along / 2)) && noCoast(place(item.s + item.along / 2)))
    return NO_WATER;
  return waterlineAt(seed, layout, item.s, item.along, source);
}

/** Whether `item` stands whole on the land inside the sand's inner edge. */
function inland(
  item: { readonly offset: number; readonly across: number },
  shore: Waterline,
): boolean {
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

/** A draw between the two ends of `range` by `t` in [0, 1). */
function drawn(range: readonly [number, number], t: number): number {
  return range[0] + t * (range[1] - range[0]);
}

/** `s` moved so a footprint `along` long stays inside `[start, start + length]` less the margin. */
function within(s: number, along: number, start: number, length: number): number {
  return Math.min(
    Math.max(s, start + SLOT_MARGIN + along / 2),
    start + length - SLOT_MARGIN - along / 2,
  );
}

/** The hash draws of an object of the countryside `item`'s slot. */
function drawsOf(seed: number, item: LandscapeItem) {
  const side = item.offset > 0 ? 1 : -1;
  const key = Math.floor(item.s * 16);
  return {
    side,
    roll: share01(seed, key, side, SALT.roll),
    spot: share01(seed, key, side, SALT.spot),
    variant: sceneryHash(seed, key, side, SALT.pick),
  };
}

/**
 * The desert's object for the countryside `item` (null: nothing stands there): saguaros, barrel
 * cacti, dry bushes and now and then a wind pump where the trees stood; red rocks, rock towers or
 * low plants where the rocks stood; wire fences; adobe houses or a large red rock in the building
 * slots; the countryside's poles go on along the road.
 */
function desertObject(seed: number, layout: RoadLayout, item: LandscapeItem): PlaceItem | null {
  const { side, roll, spot, variant } = drawsOf(seed, item);
  const outer = outerFace(layout);
  const family = familyOf(item.kind);
  if (family === 'furniture') {
    if (item.kind === 'fence') {
      const height = PLACE_SIZES.wireFence.height;
      return { ...item, kind: 'wireFence', height, variant, place: 'desert' };
    }
    return item.kind === 'pole' ? { ...item, place: 'desert' } : null;
  }
  const band = family === 'tree' ? PLACE_BANDS.tree : PLACE_BANDS.building;
  const slot = family === 'tree' ? TREE_SLOT : BUILDING_SLOT;
  const start = Math.floor(item.s / slot) * slot;
  const make = (kind: DesertKind, width: number, along: number, height: number): PlaceItem => {
    const low = outer + band.min + width / 2;
    const high = outer + band.max - width / 2;
    const centre = Math.min(Math.max(Math.abs(item.offset), low), high);
    return {
      kind,
      s: within(item.s, along, start, slot),
      offset: side * centre,
      along,
      across: width,
      height,
      quarterTurns: item.quarterTurns,
      variant,
      place: 'desert',
    };
  };
  const low = (): PlaceItem => {
    const size = spot < 0.5 ? PLACE_SIZES.barrelCactus : PLACE_SIZES.dryBush;
    return make(spot < 0.5 ? 'barrelCactus' : 'dryBush', size.width, size.along, size.height);
  };
  const rock = (
    kind: 'redRock' | 'rockTower',
    size: { readonly width: readonly [number, number]; readonly height: readonly [number, number] },
  ) => {
    const width = drawn(size.width, spot);
    return make(kind, width, width, drawn(size.height, roll));
  };
  if (family === 'building') {
    if (roll < 0.4) {
      const { width, along, height } = PLACE_SIZES.adobe;
      return make('adobe', width, along, height);
    }
    return rock('redRock', PLACE_SIZES.bigRock);
  }
  if (item.kind === 'rock') {
    if (roll < 0.35) return rock('redRock', PLACE_SIZES.redRock);
    if (roll < 0.55) return rock('rockTower', PLACE_SIZES.rockTower);
    return low();
  }
  if (roll < 0.55) {
    const height = drawn(PLACE_SIZES.saguaro.height, spot);
    const width = height * PLACE_SIZES.saguaro.spread;
    return make('saguaro', width, width, height);
  }
  if (roll < 0.88) return low();
  const { width, along, height } = PLACE_SIZES.windPump;
  return make('windPump', width, along, height);
}

/** A block of the city's row `row` (0 to 2) centred at `s`, or a small square with trees. */
function cityBlock(
  seed: number,
  layout: RoadLayout,
  row: 0 | 1 | 2,
  key: number,
  s: number,
  side: number,
): PlaceItem {
  const h = sceneryHash(seed, key, side, SALT.row + row);
  const roll = (h & 0xffff) / 65536;
  const spot = (h >>> 16) / 65536;
  const variant = sceneryHash(seed, key, side, SALT.row + 3 + row);
  const pick = variant % 5;
  const kind: CityKind =
    roll < (SQUARE_SHARE[row] ?? 0) ? 'square' : pick < 2 ? 'shop' : pick < 4 ? 'flats' : 'office';
  const band = CITY_ROWS[row] ?? CITY_ROWS[0]!;
  return {
    kind,
    s,
    offset: side * (outerFace(layout) + (band.min + band.max) / 2),
    along: drawn(PLACE_SIZES.block.along, spot),
    across: PLACE_SIZES.block.width,
    height: PLACE_SIZES[kind].height,
    quarterTurns: 0,
    variant,
    place: 'city',
  };
}

/**
 * The city's furniture for the countryside `item`, on the pavement at its own size: street lamps
 * for the poles, hedges or planted trees for the fence panels, bus stops or benches for the signs.
 * Where its pair of the same 12.5 m stretch is the city's too (`roomy`), the pavement up to
 * `CITY_PAVEMENT_REACH` is free; else it keeps to the furniture's band.
 */
function cityFurniture(
  seed: number,
  layout: RoadLayout,
  item: LandscapeItem,
  roomy: boolean,
): PlaceItem | null {
  const { side, roll, spot, variant } = drawsOf(seed, item);
  const outer = outerFace(layout);
  const low = outer + PLACE_BANDS.furniture.min;
  const high = outer + (roomy ? CITY_PAVEMENT_REACH : PLACE_BANDS.furniture.max);
  const start = Math.floor(item.s / FURNITURE_SLOT) * FURNITURE_SLOT;
  const make = (kind: CityKind, kerbside = false): PlaceItem | null => {
    const size = PLACE_SIZES[kind as 'bench'];
    const centre = kerbside ? low + size.width / 2 : across(low, high, size.width, spot);
    if (centre === null) return null;
    return {
      kind,
      s: within(item.s, size.along, start, FURNITURE_SLOT),
      offset: side * centre,
      along: size.along,
      across: size.width,
      height: size.height,
      quarterTurns: 0,
      variant,
      place: 'city',
    };
  };
  if (item.kind === 'pole') return make('streetLamp', true);
  if (item.kind === 'fence') return make(roomy && roll < 0.5 ? 'cityTree' : 'hedge');
  return make(roomy && roll < 0.6 ? 'busStop' : 'bench');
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
  const shore = waterlineBy(seed, layout, item, source);
  const picked = pickPlace(seed, family, span.index, side, at);
  // The coast's objects stand anywhere in their half of the pair (or their boat's length).
  const reach = family === 'furniture' ? item.along : Math.max(item.along, TREE_SLOT);
  const coastShore = waterlineBy(seed, layout, { ...item, along: reach }, source);
  // On the right, what would stand on the sand or in the sea gives way to the coast's.
  if (picked === 'coast' || !inland(item, shore))
    return coastObject(seed, layout, item, coastShore);
  if (picked === 'country') return { ...item, place: 'country' };
  let dressed: PlaceItem | null;
  if (picked === 'desert') {
    dressed = desertObject(seed, layout, item);
  } else if (family === 'building') {
    // The city's third row stands in every building slot (`cityThirdRow`).
    dressed = null;
  } else if (family === 'tree') {
    const row = item.kind === 'tree' ? 0 : 1;
    dressed = cityBlock(seed, layout, row, span.index * 2 + row, centre, side);
  } else {
    // The pavement is free where everything the pair can hold is on the land.
    const pair = {
      s: centre,
      offset: side * (outerFace(layout) + CITY_PAIR_REACH / 2),
      along: PAIR,
      across: CITY_PAIR_REACH,
    };
    dressed = cityFurniture(
      seed,
      layout,
      item,
      inland(pair, waterlineBy(seed, layout, pair, source)),
    );
  }
  if (dressed === null || inland(dressed, waterlineBy(seed, layout, dressed, source)))
    return dressed;
  // A block spans its whole pair, so the coast's object (which may stand anywhere in its half,
  // also on the land) gives way to the other half's block: nothing stands there.
  return family === 'tree' && picked === 'city'
    ? null
    : coastObject(seed, layout, item, coastShore);
}

/** The city's third row in the 40 m building slots of `[from, to)`: three blocks a slot. */
function cityThirdRow(
  seed: number,
  layout: RoadLayout,
  from: number,
  to: number,
  source: PlaceSource | undefined,
  out: PlaceItem[],
): void {
  for (let slot = Math.floor(from / BUILDING_SLOT); slot * BUILDING_SLOT < to; slot++) {
    const centre = slot * BUILDING_SLOT + BUILDING_SLOT / 2;
    const at = source ? source(centre) : placeAt(seed, centre);
    if (at.from !== 'city' && at.to !== 'city') continue;
    for (const side of [1, -1]) {
      if (pickPlace(seed, 'building', slot, side, at) !== 'city') continue;
      for (let k = 0; k < THIRD_ROW_BLOCKS; k++) {
        const s = slot * BUILDING_SLOT + THIRD_ROW_START + (k + 0.5) * PAIR;
        if (s < from || s >= to) continue;
        const block = cityBlock(seed, layout, 2, slot * THIRD_ROW_BLOCKS + k, s, side);
        if (inland(block, waterlineBy(seed, layout, block, source))) out.push(block);
      }
    }
  }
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
  if (kinds !== 'near') cityThirdRow(seed, layout, from, to, source, out);
  return out.sort((a, b) => a.s - b.s || a.offset - b.offset);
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

/**
 * The most objects of each place kind a window can hold: the families' capacities they come from
 * (the city's blocks: two rows of the tree family's 44 pairs' halves and the third row's 30).
 */
export const PLACE_CAPACITY: Readonly<Record<PlaceKind, number>> = Object.freeze({
  palm: 48,
  umbrella: 48,
  kiosk: 24,
  boat: 34,
  beachHouse: 10,
  ropeFence: 44,
  duneBush: 48,
  saguaro: 24,
  barrelCactus: 48,
  dryBush: 48,
  windPump: 24,
  redRock: 34,
  rockTower: 24,
  adobe: 10,
  wireFence: 44,
  shop: 74,
  flats: 74,
  office: 74,
  square: 74,
  cityTree: 44,
  streetLamp: 22,
  busStop: 23,
  bench: 23,
  hedge: 44,
});

/** The most objects a window holds in any place (spec 010's cap, the city's three rows included). */
export const PLACE_WINDOW_CAPACITY = 160;
