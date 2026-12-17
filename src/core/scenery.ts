import { createRng, nextFloat, nextInt } from './rng';
import type { RoadLayout } from './road';

/** A tree or rock beside the road, placed from the seed and its slot. */
export interface SceneryItem {
  readonly kind: 'tree' | 'rock';
  /** Road distance along the centre line. */
  readonly s: number;
  /** Signed lateral offset from the centre line, positive to the car's left. */
  readonly offset: number;
  readonly scale: number;
  /** Heading as integer quarter turns (0 to 3); the render turns it into a rotation. */
  readonly quarterTurns: number;
}

/** The stretch of road around the car that the render asks scenery for: 16 slots per side. */
export const SCENERY_WINDOW = Object.freeze({ behind: 10, ahead: 90 });

/** Length of road each side's slot covers: 16 items per side in every 100 m. */
const SLOT_LENGTH = 6.25;
/** Nearest and farthest distance beyond a barrier's inner face. */
const MIN_GAP = 2;
const MAX_GAP = 14;
const MIN_SCALE = 0.8;
const MAX_SCALE = 1.3;

/** Integer mix of seed, slot and side into one unsigned 32-bit seed (deterministic, `Math.imul`). */
function slotSeed(seed: number, slot: number, side: number): number {
  let h =
    Math.imul(seed >>> 0, 0x9e3779b1) ^
    Math.imul(slot | 0, 0x85ebca6b) ^
    (side > 0 ? 0 : 0x27d4eb2f);
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return (h ^ (h >>> 16)) >>> 0;
}

function slotItem(seed: number, layout: RoadLayout, slot: number, side: number): SceneryItem {
  const rng = createRng(slotSeed(seed, slot, side));
  const kind = nextInt(rng, 2) === 0 ? 'tree' : 'rock';
  const gap = MIN_GAP + nextFloat(rng) * (MAX_GAP - MIN_GAP);
  const s = (slot + nextFloat(rng)) * SLOT_LENGTH;
  const scale = MIN_SCALE + nextFloat(rng) * (MAX_SCALE - MIN_SCALE);
  const quarterTurns = nextInt(rng, 4);
  return { kind, s, offset: side * (layout.barrierOffset + gap), scale, quarterTurns };
}

/**
 * The scenery of the slots that start in `[from, to)`, one item per slot and side, sorted by `s`.
 * Each item depends on the seed, its slot and its side only, so overlapping windows agree.
 */
export function sceneryBetween(
  seed: number,
  layout: RoadLayout,
  from: number,
  to: number,
): SceneryItem[] {
  const first = Math.ceil(from / SLOT_LENGTH);
  const items: SceneryItem[] = [];
  for (let slot = first; slot * SLOT_LENGTH < to; slot++) {
    for (const side of [1, -1]) items.push(slotItem(seed, layout, slot, side));
  }
  return items.sort((a, b) => a.s - b.s);
}

/** Scenery as the still scene of spec 001 draws it: x across the road, z along it. */
export interface PlacedSceneryItem {
  readonly kind: 'tree' | 'rock';
  readonly x: number;
  readonly z: number;
  readonly scale: number;
  readonly quarterTurns: number;
}

/** The scenery around the start, for the still scene; removed once the render follows the road. */
export function placeScenery(seed: number, layout: RoadLayout): PlacedSceneryItem[] {
  return sceneryBetween(seed, layout, -SCENERY_WINDOW.behind, SCENERY_WINDOW.ahead).map(
    ({ kind, s, offset, scale, quarterTurns }) => ({ kind, x: offset, z: s, scale, quarterTurns }),
  );
}
