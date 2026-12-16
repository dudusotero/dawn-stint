import { createRng, nextFloat, nextInt } from './rng';
import type { RoadLayout } from './road';

/** A tree or rock beside the road, placed from the seed. */
export interface SceneryItem {
  readonly kind: 'tree' | 'rock';
  readonly x: number;
  readonly z: number;
  readonly scale: number;
  /** Heading as integer quarter turns (0 to 3); the render turns it into a rotation. */
  readonly quarterTurns: number;
}

export const SCENERY_COUNT = 32;

const PER_SIDE = SCENERY_COUNT / 2;
/** Nearest and farthest distance beyond a barrier's inner face. */
const MIN_GAP = 2;
const MAX_GAP = 14;
/** The stretch of road the scenery covers, from behind the car to beyond every horizon. */
const Z_START = -10;
const Z_END = 90;
const MIN_SCALE = 0.8;
const MAX_SCALE = 1.3;

/**
 * Places the scenery for a seed: half on each side, each side split into equal stretches along the
 * road with one item jittered inside each, so the whole length is always covered. Sorted by `z`.
 */
export function placeScenery(seed: number, layout: RoadLayout): SceneryItem[] {
  const rng = createRng(seed);
  const stretch = (Z_END - Z_START) / PER_SIDE;
  const items: SceneryItem[] = [];
  for (const side of [1, -1]) {
    for (let slot = 0; slot < PER_SIDE; slot++) {
      const kind = nextInt(rng, 2) === 0 ? 'tree' : 'rock';
      const gap = MIN_GAP + nextFloat(rng) * (MAX_GAP - MIN_GAP);
      const z = Z_START + (slot + nextFloat(rng)) * stretch;
      const scale = MIN_SCALE + nextFloat(rng) * (MAX_SCALE - MIN_SCALE);
      const quarterTurns = nextInt(rng, 4);
      items.push({ kind, x: side * (layout.barrierOffset + gap), z, scale, quarterTurns });
    }
  }
  return items.sort((a, b) => a.z - b.z);
}
