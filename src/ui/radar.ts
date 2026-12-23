/**
 * The scoreboard's speed trap warning (spec 031 FR-002): "Radar 120" from the tick the car's centre
 * reaches a trap's sign to the tick it passes the trap, red with a warning mark while the
 * speedometer shows above the limit, green with a check mark at the limit or below. Pure and read by
 * no rule: the same `speedShown` as the fine, so the two always agree.
 */
import { nextTrap, speedShown } from '../core/police';

export type RadarState = 'over' | 'within';

export interface RadarWarning {
  readonly shown: boolean;
  readonly state: RadarState | null;
  readonly mark: 'warning' | 'check' | null;
}

const HIDDEN: RadarWarning = Object.freeze({ shown: false, state: null, mark: null });

/**
 * The warning for a race of `seed` with the car's centre at `distance` going at `speed` (m/s), or
 * hidden once the race has ended.
 */
export function radarWarning(
  seed: number,
  distance: number,
  speed: number,
  ended: boolean,
): RadarWarning {
  if (ended) return HIDDEN;
  // The trap strictly ahead: its pass is the tick the centre goes beyond its place.
  const trap = nextTrap(seed, distance);
  if (distance < trap.signPlace) return HIDDEN;
  const over = speedShown(speed) > trap.limit;
  return { shown: true, state: over ? 'over' : 'within', mark: over ? 'warning' : 'check' };
}
