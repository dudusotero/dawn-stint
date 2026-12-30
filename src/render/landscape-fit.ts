/**
 * How the landscape's models stand on their objects (spec 010 FR-004, FR-006): which model of a
 * kind's set an object shows, its turn on the road and the snow's tint on it. Pure numbers, no
 * Three.js, so Vitest checks them. Presentation only: no rule reads them.
 */

import { swatch } from '../assets/palette';
import type { PlaceItem } from '../core/place-scenery';
import type { LandscapeItem } from '../core/scenery';

type Item = LandscapeItem | PlaceItem;

/** The snow's white on the landscape's models, mixed in as on spec 009's trees. */
export const LANDSCAPE_SNOW = Object.freeze({ tint: swatch('snow'), mix: 0.55 });

/** The kinds standing at any turn: the rest face the road (spec 042's included). */
const TURNING: ReadonlySet<string> = new Set([
  'tree',
  'rock',
  'palm',
  'umbrella',
  'duneBush',
  'boat',
]);

/** Which of `count` models an object shows. */
export function modelOf(item: Item, count: number): number {
  return count > 0 ? item.variant % count : 0;
}

/**
 * The object's turn about +Y from the road's direction, radians: trees and rocks by their quarter
 * turns; furniture and buildings face the road (a model baked side-on faces the road's left, so the
 * objects on the left side are turned half round).
 */
export function turnOf(item: Item): number {
  if (TURNING.has(item.kind)) return (item.quarterTurns * Math.PI) / 2;
  return item.offset > 0 ? Math.PI : 0;
}
