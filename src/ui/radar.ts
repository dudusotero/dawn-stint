/**
 * The scoreboard's speed trap warning (spec 031 FR-002, spec 036 FR-006): "Radar 120 · {n} m" from
 * the tick the car's centre reaches a trap's sign to the tick it passes the trap, red with a warning
 * mark while the controlled stretch is over or the speedometer shows above the limit, green with a
 * check mark otherwise. Pure and read by no rule: the same `speedShown` and stretch as the fine, so
 * the two always agree.
 */
import { nextTrap, speedShown, type TrapStretch } from '../core/police';

export type RadarState = 'over' | 'within';

export interface RadarWarning {
  readonly shown: boolean;
  readonly state: RadarState | null;
  readonly mark: 'warning' | 'check' | null;
  /** Metres from the car's centre to the trap's place, rounded up to a multiple of 10, so the stretch starts at 100. */
  readonly metres: number | null;
}

const HIDDEN: RadarWarning = Object.freeze({ shown: false, state: null, mark: null, metres: null });

/**
 * The warning for a race of `seed` with the car's centre at `distance` going at `speed` (m/s) and
 * the race's stretch under way, or hidden once the race has ended.
 */
export function radarWarning(
  seed: number,
  distance: number,
  speed: number,
  ended: boolean,
  stretch: TrapStretch | null = null,
): RadarWarning {
  if (ended) return HIDDEN;
  // The trap strictly ahead: its pass is the tick the centre goes beyond its place.
  const trap = nextTrap(seed, distance);
  if (distance < trap.signPlace) return HIDDEN;
  const spoiled = stretch !== null && stretch.roadDay === trap.roadDay && stretch.top > trap.limit;
  const over = spoiled || speedShown(speed) > trap.limit;
  const metres = Math.max(0, Math.ceil((trap.place - distance) / 10) * 10);
  return { shown: true, state: over ? 'over' : 'within', mark: over ? 'warning' : 'check', metres };
}
