/**
 * What the last one racing is missing (spec 047 FR-006, research R7): one pure function every page
 * runs on the race's table and what it knows of the last player's car, so the last player's page
 * and every watching page read the same numbers for the same status tick.
 */
import { IDLE_OUT_TICKS, type Mark } from '../core/idle';
import { passes, raceOutcome, type Entry, type RankedMark } from './standings';

/** Shown km of the line: metres ÷ 720 (`METRES_PER_KM` in `ui/format.ts`), so a tenth is 72 m. */
const METRES_PER_TENTH = 72;

/**
 * What a page knows of a player's car: its mark, its idle count, whether it is driven, and, from a
 * race state (the page's own car or an away car it carries), the car's place now.
 */
export interface CarIdle {
  readonly mark: Mark;
  readonly idle: number;
  readonly driven: boolean;
  /** The car's day and distance now, as the scoreboard shows them; absent from a status. */
  readonly place?: Mark;
}

export interface MissingLine {
  /** The last one racing. */
  readonly whose: number;
  /** `pass` on their own page; elsewhere `needs` while they drive, else `stopped`. */
  readonly kind: 'pass' | 'needs' | 'stopped';
  /**
   * The best mark's shown km × 10 minus the player's (both rounded down to a tenth, as every
   * distance on screen), at least 1; on the player's own page from the car's place.
   */
  readonly tenths: number;
  /** Whole seconds until the idle end, rounded up. */
  readonly seconds: number;
  /** The best mark of the players who are out. */
  readonly best: RankedMark;
}

/** Shown km × 10 of a distance: rounded down to a tenth, as `distanceText` shows it. */
const shownTenths = (distance: number): number =>
  Math.floor(Math.max(0, distance) / METRES_PER_TENTH);

/**
 * The line for viewer `you`, or null: only while one player races behind the best mark of the
 * players who raced to their own end (never when every other player left, nor once the mark passes).
 * On the last player's own page it counts from the car's place, as the scoreboard does, and goes
 * once the car is past the best mark (the win still comes by the mark, at the next command).
 */
export function missingLine(
  entries: readonly Entry[],
  you: number | null,
  cars: ReadonlyMap<number, CarIdle>,
): MissingLine | null {
  const outcome = raceOutcome(entries);
  if (outcome.phase !== 'closing' || outcome.best === null) return null;
  const whose = outcome.last;
  const car = cars.get(whose);
  if (car === undefined) return null;
  const { best } = outcome;
  const from = whose === you && car.place !== undefined ? car.place : car.mark;
  if (passes({ n: whose, ...car.mark }, best) || passes({ n: whose, ...from }, best)) return null;
  const tenths = Math.max(1, shownTenths(best.distance) - shownTenths(from.distance));
  const seconds = Math.max(0, Math.ceil((IDLE_OUT_TICKS - car.idle) / 60));
  const kind = whose === you ? 'pass' : car.driven ? 'needs' : 'stopped';
  return { whose, kind, tenths, seconds, best };
}
