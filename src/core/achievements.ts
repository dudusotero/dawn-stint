/**
 * The achievements (spec 021 FR-001, FR-002): the eleven identifiers and the rules of the nine a race
 * earns, read from the race's states before and after each tick. They stand beside the race: nothing
 * of them is in `RaceState` and no rule reads them. The two online ones follow from the room's table
 * (`onlineEarned` in `src/net/standings.ts`). Pure functions and plain data only.
 */
import { TICKS_PER_SECOND } from './car';
import { DAY_TICKS } from './day-clock';
import type { RaceState } from './race';
import { FOG_RAMP_SECONDS, SNOW_RAMP_SECONDS, dayOf, dayStretches } from './weather';

/** Every achievement, in the order the list and the notices keep. */
export const ACHIEVEMENTS = [
  'day1',
  'days5',
  'days10',
  'cleanDay',
  'snow',
  'fog',
  'overtakes100',
  'beforeSunset',
  'lastSeconds',
  'onlineFinish',
  'onlineWin',
] as const;
export type AchievementId = (typeof ACHIEVEMENTS)[number];

const DAYS_NEEDED = { day1: 1, days5: 5, days10: 10 } as const;
const OVERTAKES_NEEDED = 100;
/** The sun's centre is on the horizon at this tick of the day (spec 004 FR-002). */
export const SUNSET_TICK = 117 * TICKS_PER_SECOND;
/** The last 10 s of the day start at this tick; the sunrise that ends it counts. */
export const LAST_SECONDS_TICK = DAY_TICKS - 10 * TICKS_PER_SECOND;

const NOTHING: readonly AchievementId[] = [];

/** What `days` completed give: that many or more (plan D2). Also what a saved best gives. */
export function earnedByDays(days: number): AchievementId[] {
  return (['day1', 'days5', 'days10'] as const).filter((id) => days >= DAYS_NEEDED[id]);
}

/** A stretch's ticks with any snow on the road or any fog in the air, both included. */
interface Span {
  readonly from: number;
  readonly to: number;
}

/** What the rules remember of the day under way; every tick is a tick of the race. */
export interface Tracking {
  /** The sunrise the day began at. */
  readonly dayStart: number;
  /** Null for a race with no weather. */
  readonly snow: Span | null;
  readonly fog: Span | null;
  /** Nothing has spoiled them yet today. */
  readonly clean: boolean;
  readonly snowOpen: boolean;
  readonly fogOpen: boolean;
  /** The 100 overtakes were already counted in this race. */
  readonly hundred: boolean;
}

/** The snow's ticks of `day`, with its build-up and its melting (spec 018 FR-001). */
function snowSpan(seed: number, day: number): Span {
  const { start, end } = dayStretches(seed, day).snow;
  const first = (day - 1) * DAY_TICKS;
  const half = SNOW_RAMP_SECONDS / 2;
  return {
    from: first + (start - half) * TICKS_PER_SECOND + 1,
    to: first + (end + half) * TICKS_PER_SECOND - 1,
  };
}

/** The fog's: it thickens before its stretch and is gone at its end. */
function fogSpan(seed: number, day: number): Span {
  const { start, end } = dayStretches(seed, day).fog;
  const first = (day - 1) * DAY_TICKS;
  return {
    from: first + (start - FOG_RAMP_SECONDS) * TICKS_PER_SECOND + 1,
    to: first + end * TICKS_PER_SECOND - 1,
  };
}

/**
 * The tracking of a race from `state` on. A state in the middle of a day (a page reloaded in an
 * online race) does not know what came before: the day, and a stretch already begun, are given up.
 */
export function trackRace(state: RaceState): Tracking {
  const { day, dayTick } = dayOf(state.tick);
  const snow = state.weather && snowSpan(state.weather.seed, day);
  const fog = state.weather && fogSpan(state.weather.seed, day);
  return {
    dayStart: state.tick - dayTick,
    snow,
    fog,
    clean: dayTick === 0,
    snowOpen: snow !== null && state.tick < snow.from,
    fogOpen: fog !== null && state.tick < fog.from,
    hundred: false,
  };
}

/**
 * One tick of a driven race: what it earned, in the order of `ACHIEVEMENTS`, and the tracking for
 * the next one. A drive with no target (the title screen's) earns nothing.
 */
export function trackTick(
  tracking: Tracking,
  before: RaceState,
  after: RaceState,
): { readonly tracking: Tracking; readonly earned: readonly AchievementId[] } {
  if (before.day === null || after.day === null || after.tick === before.tick)
    return { tracking, earned: NOTHING };
  const { tick } = after;
  const crashed = after.crash.last?.tick === tick;
  const spoiled = crashed || after.car.surface !== 'road';
  const within = (span: Span | null): boolean =>
    span !== null && tick >= span.from && tick <= span.to;
  const clean = tracking.clean && !crashed;
  const snowOpen = tracking.snowOpen && !(spoiled && within(tracking.snow));
  const fogOpen = tracking.fogOpen && !(spoiled && within(tracking.fog));
  const hundred = tracking.hundred || after.overtakes.count >= OVERTAKES_NEEDED;

  const completed = after.day.number > before.day.number;
  const snowDone = snowOpen && tick === tracking.snow?.to;
  const fogDone = fogOpen && tick === tracking.fog?.to;
  // On the sunrise itself the next day has already begun, with its own target not met (plan D3).
  const met = !before.day.met && (after.day.met || completed);

  let earned = NOTHING;
  if (completed || snowDone || fogDone || met || hundred !== tracking.hundred) {
    const dayTick = tick - tracking.dayStart;
    earned = [
      ...(completed ? earnedByDays(after.day.number - 1) : NOTHING),
      ...(completed && clean ? (['cleanDay'] as const) : NOTHING),
      ...(snowDone ? (['snow'] as const) : NOTHING),
      ...(fogDone ? (['fog'] as const) : NOTHING),
      ...(hundred && !tracking.hundred ? (['overtakes100'] as const) : NOTHING),
      ...(met && dayTick < SUNSET_TICK ? (['beforeSunset'] as const) : NOTHING),
      ...(met && dayTick >= LAST_SECONDS_TICK ? (['lastSeconds'] as const) : NOTHING),
    ];
  }

  if (tick % DAY_TICKS === 0) return { tracking: { ...trackRace(after), hundred }, earned };
  const same =
    clean === tracking.clean &&
    snowOpen === tracking.snowOpen &&
    fogOpen === tracking.fogOpen &&
    hundred === tracking.hundred;
  return { tracking: same ? tracking : { ...tracking, clean, snowOpen, fogOpen, hundred }, earned };
}
