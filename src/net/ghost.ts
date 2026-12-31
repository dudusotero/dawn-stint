/**
 * Where another player's ghost is drawn on the viewer's road (spec 013 FR-004; research R11):
 * from their latest status moved on along the road at its speed (0.5 s at most), with a correction
 * that shrinks to 0 over 200 ms when a new status disagrees with the place drawn. Presentation
 * only: no rule reads a ghost.
 */
import { playerColor } from '../assets/palette';
import { createRace, stepRace, type InputCommand, type RaceState } from '../core/race';
import { DAY_TICKS } from '../core/day-clock';
import { dayTarget } from '../core/days';
import { ROAD_LAYOUT, startCarPlace } from '../core/road';
import type { RoadPath } from '../core/road-path';
import { isAwayState, type RaceParams, type RoomPlayer, type Status } from './protocol';
import { keep, type Kept } from './standings';

export const TICKS_PER_SECOND = 60;
/** A status is moved on for at most this many ticks (0.5 s). */
export const EXTRAPOLATE_TICKS = 30;
/** A new status is blended in over this long. */
export const BLEND_MS = 200;
/** A ghost with no status for this long (and not away) is dimmed. */
export const STALE_MS = 500;
export const GHOST_OPACITY = 0.5;
export const STALE_OPACITY = 0.2;
/** The drawn stretch of road around the viewer's car (`TRAFFIC_DRAW_WINDOW`). */
export const DRAWN_STRETCH = Object.freeze({ behind: 26, ahead: 116 });

export interface Place {
  readonly distance: number;
  readonly offset: number;
  readonly heading: number;
}

/** The place of `status` at the viewer's tick `tick`. */
export function ghostPlace(status: Status, tick: number): Place {
  const dt = Math.min(EXTRAPOLATE_TICKS, Math.max(-EXTRAPOLATE_TICKS, tick - status.tick));
  return {
    distance: status.distance + (status.speed * dt) / TICKS_PER_SECOND,
    offset: status.offset,
    heading: status.heading,
  };
}

export interface Correction {
  readonly distance: number;
  readonly offset: number;
  /** Ms the correction was made. */
  readonly at: number;
}

export const NO_CORRECTION: Correction = Object.freeze({ distance: 0, offset: 0, at: 0 });

/** The share of a correction left at `now`: 1 when made, 0 after `BLEND_MS`. */
export function correctionShare(correction: Correction, now: number): number {
  const since = now - correction.at;
  if (since <= 0) return 1;
  return since >= BLEND_MS ? 0 : 1 - since / BLEND_MS;
}

/** `place` with what is left of `correction` added at `now`. */
export function corrected(place: Place, correction: Correction, now: number): Place {
  const share = correctionShare(correction, now);
  if (share === 0) return place;
  return {
    distance: place.distance + correction.distance * share,
    offset: place.offset + correction.offset * share,
    heading: place.heading,
  };
}

/**
 * The correction made when a new status arrives at `now`: what was drawn just before minus the
 * new status's place at the same tick, so the drawn place does not jump.
 */
export function newCorrection(drawn: Place, next: Place, now: number): Correction {
  return { distance: drawn.distance - next.distance, offset: drawn.offset - next.offset, at: now };
}

export function isStale(arrivedAt: number, now: number): boolean {
  return now - arrivedAt > STALE_MS;
}

/** Metres from the viewer's car to the ghost along the road (positive ahead). */
export function gapOf(ghostDistance: number, viewerDistance: number): number {
  return ghostDistance - viewerDistance;
}

/** Below this share of a car's size apart, a ghost stands inside the viewer's car and is not drawn over it. */
const INSIDE = 0.25;
const OWN_CAR = startCarPlace(ROAD_LAYOUT);

/**
 * How much of a ghost shows over the viewer's own car: 0 while the two are in the same place, 1
 * once they no longer overlap. Two cars drawn in one place fight for every pixel, and the player's
 * own car has to stay readable.
 */
export function clearShare(gap: number, side: number): number {
  const apart = Math.max(Math.abs(gap) / OWN_CAR.length, Math.abs(side) / OWN_CAR.width);
  const k = Math.min(1, Math.max(0, (apart - INSIDE) / (1 - INSIDE)));
  return k * k * (3 - 2 * k);
}

/** The ticks over which the day's ghost fades out before its try's end (spec 043 FR-004). */
export const END_FADE_TICKS = 30;

/** How much of the day's ghost shows at `tick` for a try that ended at `end`: 1, then down to 0. */
export function endFade(tick: number, end: number): number {
  return Math.min(1, Math.max(0, (end - tick) / END_FADE_TICKS));
}

export function inDrawnStretch(gap: number): boolean {
  return gap >= -DRAWN_STRETCH.behind && gap <= DRAWN_STRETCH.ahead;
}

/** A ghost of the room's race as the viewer's page shows it. */
export interface ShownGhost<G> {
  readonly ghost: G;
  /** Who it is, with the car and the number its drawing follows (spec 022 FR-007). */
  readonly player: RoomPlayer;
  readonly place: Place;
  /** The player's colour in the room. */
  readonly color: number;
  readonly gap: number;
  /** On the drawn stretch, else told by a marker. */
  readonly drawn: boolean;
}

/**
 * The ghosts to show, in the order of their numbers: everyone still racing but the page's own player
 * `you`, the followed player included while `you` watches. `viewer` is the distance of the car the
 * page looks at, and at most `max` are drawn.
 */
export function ghostsToShow<G extends { readonly number: number; readonly kept: Kept | null }>(
  ghosts: Iterable<G>,
  players: readonly RoomPlayer[],
  cars: ReadonlyMap<number, { readonly place: Place }>,
  you: number | null,
  viewer: number,
  max: number,
): ShownGhost<G>[] {
  let draws = 0;
  return [...ghosts]
    .sort((a, b) => a.number - b.number)
    .flatMap((ghost) => {
      const player = players.find((p) => p.n === ghost.number);
      const place = cars.get(ghost.number)?.place;
      if (!player?.racing || ghost.number === you || !place) return [];
      if (ghost.kept !== null && ghost.kept.latest.result !== null) return [];
      const gap = gapOf(place.distance, viewer);
      const drawn = inDrawnStretch(gap) && draws < max;
      if (drawn) draws += 1;
      return [{ ghost, player, place, color: playerColor(ghost.number), gap, drawn }];
    });
}

/**
 * The away state `value` of the room's race `params` as this page may step it, or null when it is
 * refused. Only the car, the crash, the overtakes, the day's progress (with spec 041's surplus), the police (spec 026) and
 * the idle count with the mark (spec 047) come from the message; the traffic, the weather and the day's number and target follow from the room's race, so a crafted
 * plan never reaches the rules (FR-007).
 */
export function awayRace(value: unknown, params: RaceParams): RaceState | null {
  if (!isAwayState(value, params.seed) || value.day === null) return null;
  // Only an online race's state has the idle count and the mark (spec 047 FR-004).
  if (value.idle === undefined) return null;
  const room = createRace(params.seed, {
    ...(params.target !== null && { target: params.target }),
    ...(params.day !== null && { startDay: params.day }),
    idle: true,
  });
  if (room.day === null || value.tick < room.tick) return null;
  const { firstTarget } = room.day;
  const number = Math.floor(value.tick / DAY_TICKS) + 1;
  const target = dayTarget(number, firstTarget);
  const left = Math.min(value.day.left, target);
  // The surplus and the amount carried come back with the page (spec 041 FR-007); a race's first
  // day carries nothing.
  const surplus = left === 0 ? value.day.surplus : 0;
  const carried = number === 1 ? 0 : value.day.carried;
  return {
    seed: room.seed,
    tick: value.tick,
    car: value.car,
    lastCommand: value.lastCommand,
    traffic: room.traffic,
    weather: room.weather,
    crash: value.crash,
    overtakes: value.overtakes,
    day: { number, target, left, met: left === 0, firstTarget, surplus, carried },
    result: null,
    police: value.police,
    nitro: value.nitro,
    close: value.close,
    idle: { count: value.idle.count, ever: value.idle.ever, mark: { ...value.idle.mark } },
  };
}

/** An away car is stepped at most this many ticks a frame (10 s of race), so catching up spreads over frames. */
export const AWAY_STEPS_PER_FRAME = 600;

const NO_INPUT: InputCommand = Object.freeze({ steer: 0, brake: false });

/**
 * `car` stepped with no input toward `tick`, at most `AWAY_STEPS_PER_FRAME` ticks, every sunrise on
 * the way kept, or null when the rules throw on it (a malformed state that got through): the caller
 * drops that away car.
 */
export function stepAwayCar(car: Kept, tick: number, path: RoadPath): Kept | null {
  let kept = car;
  try {
    for (let i = 0; i < AWAY_STEPS_PER_FRAME; i++) {
      const state = kept.latest;
      if (state.tick >= tick || state.result !== null) break;
      kept = keep(kept, stepRace(state, NO_INPUT, path));
    }
  } catch {
    return null;
  }
  return kept;
}
