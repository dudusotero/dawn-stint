import { trapsBetween } from './police';
import { createRng, nextFloat, nextInt, type Rng } from './rng';
import type { RoadLayout } from './road';

/**
 * The landscape beside the road (spec 010 FR-004, FR-005): six kinds placed from the seed and the
 * road only, read by no rule (nothing here causes a crash or slows the car, design FR-015). Each
 * object comes from an integer hash of the seed, its slot and its side, so overlapping windows agree
 * and every device draws the same objects. Four slot families keep the kinds in their own bands, so
 * no two footprints meet:
 *
 * - trees and rocks: one per 6.25 m slot and side (16 per side in every 100 m, spec 002), one tree
 *   and one rock in every pair of slots, centres 5 m to 14 m beyond the barrier's inner face and in
 *   the middle half of their slot;
 * - roadside furniture: one 12.5 m slot per side holds a sign, a pole, one or two fence panels, or
 *   nothing, its nearest part 1.5 m to 2 m beyond the barrier's outer face;
 * - buildings: one 40 m slot per side holds a low building or nothing, 25 m to 60 m beyond the outer
 *   face.
 *
 * Every object is at most 6 m tall, so its top stays under half the horizon's share above the
 * horizon line on the race and the title cameras (plan, R2). Plain data, deterministic arithmetic.
 */

export type LandscapeKind = 'tree' | 'rock' | 'sign' | 'pole' | 'fence' | 'building';

export const LANDSCAPE_KINDS: readonly LandscapeKind[] = Object.freeze([
  'tree',
  'rock',
  'sign',
  'pole',
  'fence',
  'building',
]);

/** A landscape object: its footprint is `along` × `across` metres centred on (`s`, `offset`). */
export interface LandscapeItem {
  readonly kind: LandscapeKind;
  /** Road distance of the footprint's centre along the centre line. */
  readonly s: number;
  /** Signed lateral offset of the footprint's centre, positive to the car's left. */
  readonly offset: number;
  readonly along: number;
  readonly across: number;
  readonly height: number;
  /** Heading as integer quarter turns (0 to 3) for trees and rocks; 0 for the rest, which face the road. */
  readonly quarterTurns: number;
  /** Which model of the kind's set it shows (the render takes it modulo the set's size). */
  readonly variant: number;
  /** A speed trap's "Radar 120" sign (spec 026), at its road day; absent on every other object. */
  readonly trapDay?: number;
}

/**
 * A speed trap's sign (spec 026 FR-005, spec 031 FR-001): a speed limit sign on a post, its round
 * 1.6 m face and its "Radar" plate turned to the oncoming cars, on the right, its nearest part 1.7 m
 * beyond the barrier's outer face (so it stays clear of the nearest tree), `SIGN_BEFORE` metres
 * before the trap. The furniture of the right side gives way to it. Its top stands 2.35 m high, so
 * that it lies wholly below the horizon line from 15 to 30 m ahead of the car
 * (tests/render/trap-sign.test.ts). It is drawn by its own mesh (`render/trap-sign-mesh.ts`), never
 * by a model of the `scenery.sign` set.
 */
export const TRAP_SIGN = Object.freeze({
  along: 0.3,
  across: 1.6,
  height: 2.35,
  beyond: 1.7,
  variant: 1,
});
/** Metres kept clear along the road on each side of the trap sign's footprint. */
const TRAP_SIGN_CLEAR = 0.5;

/**
 * The window drawn around the car, metres of road distance: 30 m behind to 90 m ahead, and to 120 m
 * ahead for the buildings, which show above the horizon line from about 105 m ahead (spec 010).
 */
export const SCENERY_WINDOW = Object.freeze({ behind: 30, ahead: 90, buildingsAhead: 120 });

/** The barrier's thickness: its outer face is this far beyond `barrierOffset`. */
export const BARRIER_THICKNESS = 0.3;

const TREE_SLOT = 6.25;
const FURNITURE_SLOT = 12.5;
const BUILDING_SLOT = 40;

/** Trees and rocks: centres this far beyond the barrier's inner face. */
export const TREE_BAND = Object.freeze({ min: 5, max: 14 });
/** Furniture: nearest part this far beyond the barrier's outer face. */
export const FURNITURE_BAND = Object.freeze({ min: 1.5, max: 2 });
/** Buildings: the whole footprint this far beyond the barrier's outer face. */
export const BUILDING_BAND = Object.freeze({ min: 25, max: 60 });
/** The tallest object of any kind, metres. */
export const MAX_HEIGHT = 6;

/** Sizes at scale 1 and scale ranges. */
const TREE = { radius: 1.2, height: 5, scale: [0.8, 1.15] } as const;
const ROCK = { radius: 0.9, height: 1.2, scale: [0.7, 1.25] } as const;
const SIGN = { width: [1.8, 2.4], depth: 0.45, height: [2.2, 3] } as const;
const POLE = { along: 1.6, across: 0.5, height: [5, 6] } as const;
export const FENCE_PANEL = 4;
const FENCE = { gap: 0.05, depth: 0.15, height: [1, 1.2] } as const;
const BUILDING = { height: [4.5, 6], along: 1.5, across: 1.2 } as const;

const SALT = { tree: 0, pair: 0x51ed27, furniture: 0x2c1b3c6d, building: 0x297a2d39 } as const;

/** Integer mix of seed, slot, side and a family salt into one unsigned 32-bit seed (`Math.imul`). */
function slotSeed(seed: number, slot: number, side: number, salt: number): number {
  let h =
    Math.imul(seed >>> 0, 0x9e3779b1) ^
    Math.imul(slot | 0, 0x85ebca6b) ^
    (side > 0 ? 0 : 0x27d4eb2f) ^
    salt;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return (h ^ (h >>> 16)) >>> 0;
}

function between(rng: Rng, range: readonly [number, number]): number {
  return range[0] + nextFloat(rng) * (range[1] - range[0]);
}

function outerFace(layout: RoadLayout): number {
  return layout.barrierOffset + BARRIER_THICKNESS;
}

/** The tree or the rock of a 6.25 m slot. */
function treeSlot(seed: number, layout: RoadLayout, slot: number, side: number): LandscapeItem {
  const pair = Math.floor(slot / 2);
  const treeFirst = (slotSeed(seed, pair, side, SALT.pair) & 1) === 0;
  const isTree = (slot - pair * 2 === 0) === treeFirst;
  const rng = createRng(slotSeed(seed, slot, side, SALT.tree));
  const gap = between(rng, [TREE_BAND.min, TREE_BAND.max]);
  const s = (slot + 0.25 + 0.5 * nextFloat(rng)) * TREE_SLOT;
  const shape = isTree ? TREE : ROCK;
  const scale = between(rng, shape.scale);
  const quarterTurns = nextInt(rng, 4);
  const variant = nextInt(rng, 1 << 16);
  const size = 2 * shape.radius * scale;
  return {
    kind: isTree ? 'tree' : 'rock',
    s,
    offset: side * (layout.barrierOffset + gap),
    along: size,
    across: size,
    height: shape.height * scale,
    quarterTurns,
    variant,
  };
}

/** The sign, the pole or the fence panels of a 12.5 m slot (none for one slot in six). */
function furnitureSlot(
  seed: number,
  layout: RoadLayout,
  slot: number,
  side: number,
  out: LandscapeItem[],
): void {
  const rng = createRng(slotSeed(seed, slot, side, SALT.furniture));
  const roll = nextInt(rng, 6);
  const beyond = between(rng, [FURNITURE_BAND.min, FURNITURE_BAND.max]);
  const start = slot * FURNITURE_SLOT;
  const variant = nextInt(rng, 1 << 16);
  const at = (across: number): number => side * (outerFace(layout) + beyond + across / 2);
  if (roll === 0) {
    const along = between(rng, SIGN.width);
    const height = between(rng, SIGN.height);
    const s = start + along / 2 + 0.5 + nextFloat(rng) * (FURNITURE_SLOT - along - 1);
    out.push({
      kind: 'sign',
      s,
      offset: at(SIGN.depth),
      along,
      across: SIGN.depth,
      height,
      quarterTurns: 0,
      variant,
    });
  } else if (roll <= 2) {
    const height = between(rng, POLE.height);
    const s = start + POLE.along / 2 + 0.5 + nextFloat(rng) * (FURNITURE_SLOT - POLE.along - 1);
    out.push({
      kind: 'pole',
      s,
      offset: at(POLE.across),
      along: POLE.along,
      across: POLE.across,
      height,
      quarterTurns: 0,
      variant,
    });
  } else if (roll <= 4) {
    const panels = 1 + nextInt(rng, 2);
    const height = between(rng, FENCE.height);
    const length = panels * FENCE_PANEL + (panels - 1) * FENCE.gap;
    const first = start + 0.5 + nextFloat(rng) * (FURNITURE_SLOT - 1 - length);
    for (let i = 0; i < panels; i++) {
      const s = first + FENCE_PANEL / 2 + i * (FENCE_PANEL + FENCE.gap);
      out.push({
        kind: 'fence',
        s,
        offset: at(FENCE.depth),
        along: FENCE_PANEL,
        across: FENCE.depth,
        height,
        quarterTurns: 0,
        variant,
      });
    }
  }
}

/** The building of a 40 m slot, or none (one slot in two). */
function buildingSlot(
  seed: number,
  layout: RoadLayout,
  slot: number,
  side: number,
): LandscapeItem | null {
  const rng = createRng(slotSeed(seed, slot, side, SALT.building));
  if (nextFloat(rng) >= 0.5) return null;
  const height = between(rng, BUILDING.height);
  const along = BUILDING.along * height;
  const across = BUILDING.across * height;
  const beyond =
    BUILDING_BAND.min + nextFloat(rng) * (BUILDING_BAND.max - BUILDING_BAND.min - across);
  const s = slot * BUILDING_SLOT + along / 2 + 1 + nextFloat(rng) * (BUILDING_SLOT - along - 2);
  const variant = nextInt(rng, 1 << 16);
  return {
    kind: 'building',
    s,
    offset: side * (outerFace(layout) + beyond + across / 2),
    along,
    across,
    height,
    quarterTurns: 0,
    variant,
  };
}

function pushInRange(out: LandscapeItem[], item: LandscapeItem | null, from: number, to: number) {
  if (item !== null && item.s >= from && item.s < to) out.push(item);
}

/** A trap sign's centre across the road (on the right, negative). */
export function trapSignOffset(layout: RoadLayout): number {
  return -(outerFace(layout) + TRAP_SIGN.beyond + TRAP_SIGN.across / 2);
}

/** The trap signs whose centre lies in `[from, to)` (spec 026). */
function trapSigns(seed: number, layout: RoadLayout, from: number, to: number): LandscapeItem[] {
  const offset = trapSignOffset(layout);
  return trapsBetween(seed, from - SIGN_REACH, to + SIGN_REACH)
    .filter((trap) => trap.signPlace >= from && trap.signPlace < to)
    .map((trap) => ({
      kind: 'sign',
      s: trap.signPlace,
      offset,
      along: TRAP_SIGN.along,
      across: TRAP_SIGN.across,
      height: TRAP_SIGN.height,
      quarterTurns: 0,
      variant: TRAP_SIGN.variant,
      trapDay: trap.roadDay,
    }));
}

/** The traps searched around a window so that a sign 300 m before its trap is found. */
const SIGN_REACH = 400;

/** True when `item`, an object of the right side's furniture band, meets one of the trap `signs`. */
function meetsSign(item: LandscapeItem, signs: readonly LandscapeItem[]): boolean {
  if (item.offset >= 0 || item.kind === 'tree' || item.kind === 'rock') return false;
  if (item.kind === 'building') return false;
  return signs.some(
    (sign) => Math.abs(item.s - sign.s) < (item.along + sign.along) / 2 + TRAP_SIGN_CLEAR,
  );
}

/**
 * The landscape objects whose centre `s` lies in `[from, to)`, sorted by `s`; with `kinds`
 * 'buildings' only the buildings, with 'near' every other kind, with 'all' both. With `traps` (a
 * race with traffic, spec 026) the speed traps' signs stand among them and the furniture of the
 * right side gives way to them.
 */
export function landscapeBetween(
  seed: number,
  layout: RoadLayout,
  from: number,
  to: number,
  kinds: 'all' | 'near' | 'buildings' = 'all',
  traps = false,
): LandscapeItem[] {
  const items: LandscapeItem[] = [];
  const sides = [1, -1] as const;
  if (kinds !== 'buildings') {
    for (let slot = Math.floor(from / TREE_SLOT); slot * TREE_SLOT < to; slot++) {
      for (const side of sides) pushInRange(items, treeSlot(seed, layout, slot, side), from, to);
    }
    const furniture: LandscapeItem[] = [];
    for (let slot = Math.floor(from / FURNITURE_SLOT); slot * FURNITURE_SLOT < to; slot++) {
      for (const side of sides) furnitureSlot(seed, layout, slot, side, furniture);
    }
    // A sign just outside the window still clears its neighbours inside it.
    const signs = traps ? trapSigns(seed, layout, from - FURNITURE_SLOT, to + FURNITURE_SLOT) : [];
    for (const item of furniture) if (!meetsSign(item, signs)) pushInRange(items, item, from, to);
    for (const sign of signs) pushInRange(items, sign, from, to);
  }
  if (kinds !== 'near') {
    for (let slot = Math.floor(from / BUILDING_SLOT); slot * BUILDING_SLOT < to; slot++) {
      for (const side of sides)
        pushInRange(items, buildingSlot(seed, layout, slot, side), from, to);
    }
  }
  return items.sort((a, b) => a.s - b.s || a.offset - b.offset);
}

/** The landscape drawn around the car at road distance `anchor`: `SCENERY_WINDOW`. */
export function landscapeWindow(
  seed: number,
  layout: RoadLayout,
  anchor: number,
  traps = false,
): LandscapeItem[] {
  const from = anchor - SCENERY_WINDOW.behind;
  return [
    ...landscapeBetween(seed, layout, from, anchor + SCENERY_WINDOW.ahead, 'near', traps),
    ...landscapeBetween(seed, layout, from, anchor + SCENERY_WINDOW.buildingsAhead, 'buildings'),
  ].sort((a, b) => a.s - b.s || a.offset - b.offset);
}

/** How far an object's nearest part stands beyond the barrier's outer face, metres. */
export function beyondBarrier(item: LandscapeItem, layout: RoadLayout): number {
  const offset = item.offset < 0 ? -item.offset : item.offset;
  return offset - item.across / 2 - outerFace(layout);
}

/**
 * The most objects `landscapeWindow` can hold: per window and side, at most 11 trees and 11 rocks
 * (20 slots of 6.25 m in 120 m, alternating in pairs, plus one at each end), 11 furniture slots of
 * 12.5 m (two fence panels each at most) and 5 building slots of 40 m in 150 m.
 */
export const LANDSCAPE_CAPACITY: Readonly<Record<LandscapeKind, number>> = Object.freeze({
  tree: 24,
  rock: 24,
  // One more for a speed trap's sign (spec 026), which may stand where a pole stood.
  sign: 23,
  pole: 22,
  fence: 44,
  building: 10,
});
