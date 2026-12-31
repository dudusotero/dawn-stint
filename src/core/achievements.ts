/**
 * The achievements (spec 021 FR-001, FR-002; spec 027 FR-001, FR-002; spec 033 FR-006; spec 036
 * FR-005; spec 039 FR-007; spec 041 FR-006): the twenty-five identifiers and the rules of the twenty-three a race earns, read from the race's
 * states before and after each tick. They stand beside the race: nothing
 * of them is in `RaceState` and no rule reads them. The two online ones follow from the room's table
 * (`onlineEarned` in `src/net/standings.ts`). Pure functions and plain data only.
 */
import { TICKS_PER_SECOND } from './car';
import { NEEDLE_NEEDED, linkOnTick } from './close-chain';
import { DAY_TICKS, timeOfDay } from './day-clock';
import { PLACES, placeAt, placeNow, type Place } from './places';
import { COUNT_WINDOW } from './overtakes';
import { NITRO_TICKS } from './nitro';
import {
  SPEEDOMETER_FACTOR,
  SPEED_LIMIT_SHOWN,
  pursuitUnderWay,
  speedShown,
  type TrapPass,
} from './police';
import { TOP_SPEED } from './car';
import type { RaceState } from './race';
import { ROLES, vehicleRole, type VehicleRole } from './roles';
import { trafficBetween, type Vehicle } from './traffic';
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
  'cleanGetaway',
  'byTheBook',
  'emergencyConvoy',
  'signalReader',
  'fullSend',
  'pureEngine',
  'turboGetaway',
  'sayCheese',
  'goodDeal',
  'paintSaver',
  'weavingThrough',
  'nervesOfSteel',
  'headStart',
  'onARoll',
  'grandTour',
  'cityLights',
  'ownRival',
  'thirdTimeLucky',
  'bestOfThree',
  'threadTheNeedle',
] as const;
export type AchievementId = (typeof ACHIEVEMENTS)[number];

/**
 * The days completed in one race each day achievement asks for. `days10` ("Endless road") asked for
 * 10 days in spec 021; spec 045 lowered it to 7 (the day the target reaches its top), but the
 * identifier stays `days10`: it is what `dawn-stint.achievements` keeps, and renaming it would take
 * the achievement away from every player who already earned it.
 */
const DAYS_NEEDED = { day1: 1, days5: 5, days10: 7 } as const;
const OVERTAKES_NEEDED = 100;
/** The nitros added by clean radar stretches that `goodDeal` asks for in one race (spec 036 FR-005). */
export const RADAR_NITROS_NEEDED = 3;
/** Close passes within `WEAVE_TICKS` that `weavingThrough` asks for (spec 039 FR-007). */
export const WEAVE_NEEDED = 4;
/** 6 s: the first to the last of them at most this many ticks apart. */
export const WEAVE_TICKS = 360;
/** Close passes in one race day without a crash that `nervesOfSteel` asks for. */
export const NERVES_NEEDED = 20;
/** The traps whose whole stretch was at the limit or under it that `byTheBook` asks for in one race. */
export const TRAPS_NEEDED = 5;
/** The overtakes of a signalling car or van that `signalReader` asks for in one race. */
export const SIGNALS_NEEDED = 25;
/** The lane change's phases in which its signal is on (spec 025), lit or between blinks. */
const SIGNALLING = new Set(['signal', 'move', 'signalBack', 'moveBack']);
/** The sun's centre is on the horizon at this tick of the day (spec 004 FR-002). */
export const SUNSET_TICK = 117 * TICKS_PER_SECOND;
/** The last 10 s of the day start at this tick; the sunrise that ends it counts. */
export const LAST_SECONDS_TICK = DAY_TICKS - 10 * TICKS_PER_SECOND;

/** The overtakes carried into a day that `headStart` asks for (spec 041 FR-006). */
export const HEAD_START_NEEDED = 20;
/** The sunrises in a row carrying 1 or more that `onARoll` asks for. */
export const ROLL_NEEDED = 3;

/** The overtakes during a single nitro that `fullSend` asks for (spec 033 FR-006). */
export const BURST_NEEDED = 5;
/** The speed shown above which a trap's pass earns `sayCheese`. */
export const CHEESE_SHOWN = 250;
/** A nitro's window for `fullSend` closes after its 3 s on the first tick shown at or under this. */
const TOP_SHOWN = TOP_SPEED * SPEEDOMETER_FACTOR;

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
  /** The traps of the race whose whole stretch was at the limit or under it (`byTheBook`). */
  readonly traps: number;
  /** The nitros added by clean radar stretches in the race (spec 036 `goodDeal`). */
  readonly radarNitros: number;
  /** The roles overtaken today, in the order of `ROLES` (`emergencyConvoy`). */
  readonly roles: readonly VehicleRole[];
  /** The overtakes of a signalling car or van in the race (`signalReader`). */
  readonly signals: number;
  /** No crash in the race as far as the rules have seen it. */
  readonly crashFree: boolean;
  /** The nitro whose overtakes `fullSend` counts (spec 033): its press tick and its passes. */
  readonly burst: { readonly start: number; readonly passes: number } | null;
  /** No nitro used yet in the day under way, from a sunrise the tracking saw (`pureEngine`). */
  readonly pureOpen: boolean;
  /** The start of the pursuit a nitro was used in (`turboGetaway`), or null. */
  readonly turbo: number | null;
  /** The ticks of the race's last close passes, at most `WEAVE_NEEDED − 1` (spec 039). */
  readonly weave: readonly number[];
  /** Close passes since the day's sunrise, or since the tracking started (`nervesOfSteel`). */
  readonly closeDay: number;
  /** No crash outside protection since then. */
  readonly steady: boolean;
  /** The sunrises in a row the tracking saw that carried 1 or more overtakes (spec 041 `onARoll`). */
  readonly roll: number;
  /** The place at the car now (spec 042, the rules' `placeNow`, never a forced one). */
  readonly place: Place;
  /** The places entered in the race, in the order entered, the start's first (`grandTour`). */
  readonly placesEntered: readonly Place[];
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
    traps: 0,
    radarNitros: 0,
    roles: [],
    signals: 0,
    crashFree: state.crash.last === null,
    burst: null,
    pureOpen: dayTick === 0,
    turbo: null,
    weave: [],
    closeDay: 0,
    steady: true,
    roll: 0,
    place: placeHere(state),
    placesEntered: [placeHere(state)],
  };
}

/** The rules' place at the car (spec 042). */
function placeHere(state: RaceState): Place {
  return placeNow(placeAt(state.seed, state.car.distance));
}

/** The vehicles a tick's passes left wholly behind the car: spec 005's passes, with their states. */
function overtaken(before: RaceState, after: RaceState): Vehicle[] {
  if (after.traffic === null || after.overtakes.passes === before.overtakes.passes) return [];
  const was = new Map(before.overtakes.sides);
  const passed = new Set(
    after.overtakes.sides
      .filter(([id, side]) => side === 'behind' && was.get(id) === 'ahead')
      .map(([id]) => id),
  );
  const d = after.car.distance;
  return trafficBetween(after.traffic, after.tick, d - COUNT_WINDOW, d + COUNT_WINDOW).filter((v) =>
    passed.has(v.id),
  );
}

/**
 * The trap line the car passed on this tick, as `stepRace` recorded it (spec 036 FR-004), or null: a
 * bust's tick and a race with no traffic record none.
 */
function linePassed(before: RaceState, after: RaceState): TrapPass | null {
  const pass = after.police.lastPass;
  if (pass === null || pass === before.police.lastPass || pass.tick !== after.tick) return null;
  return pass;
}

/**
 * `fullSend`'s window after the tick (spec 033 research R6): a press opens a new one, the tick's
 * passes count while it is open, and it closes once its nitro was stopped early, or after its 3 s on
 * the first tick shown at 200 or under.
 */
function nextBurst(burst: Tracking['burst'], after: RaceState, passes: number): Tracking['burst'] {
  const nitro = after.nitro;
  if (nitro === null) return null;
  const { tick } = after;
  let open = burst;
  if (nitro.start === tick) open = { start: tick, passes: 0 };
  if (open === null) return null;
  return { start: open.start, passes: open.passes + passes };
}

function burstCloses(burst: NonNullable<Tracking['burst']>, after: RaceState): boolean {
  const nitro = after.nitro;
  if (nitro === null || nitro.start !== burst.start || nitro.end === null) return true;
  if (after.tick < nitro.end) return false;
  if (nitro.end - nitro.start < NITRO_TICKS) return true;
  return speedShown(after.car.speed) <= TOP_SHOWN;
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
  const crashFree = tracking.crashFree && !crashed;
  const line = linePassed(before, after);
  const traps = tracking.traps + (line !== null && line.top <= SPEED_LIMIT_SHOWN ? 1 : 0);
  const radarNitros = tracking.radarNitros + (line?.reward ?? 0);
  let { roles, signals } = tracking;
  for (const vehicle of overtaken(before, after)) {
    const role = vehicleRole(vehicle);
    if (role !== null && !roles.includes(role))
      roles = ROLES.filter((r) => r === role || roles.includes(r));
    if (vehicle.kind !== 'truck' && vehicle.change && SIGNALLING.has(vehicle.change.phase))
      signals += 1;
  }
  const pursuit = after.police.pursuit;
  const getaway = pursuit !== null && pursuit.end === tick && after.result === null;
  const book = tracking.traps < TRAPS_NEEDED && traps >= TRAPS_NEEDED;
  const deal = tracking.radarNitros < RADAR_NITROS_NEEDED && radarNitros >= RADAR_NITROS_NEEDED;
  const convoy = tracking.roles.length < ROLES.length && roles.length === ROLES.length;
  const reader = crashFree && tracking.signals < SIGNALS_NEEDED && signals >= SIGNALS_NEEDED;

  // The nitro's four (spec 033 FR-006). A press always sets the nitro's `start` to its tick.
  const pressed = after.nitro !== null && after.nitro.start === tick;
  const passes = after.overtakes.passes - before.overtakes.passes;
  const opened = nextBurst(tracking.burst, after, passes);
  const send =
    opened !== null &&
    opened.passes >= BURST_NEEDED &&
    (tracking.burst?.start !== opened.start || tracking.burst.passes < BURST_NEEDED);
  const burst = opened !== null && burstCloses(opened, after) ? null : opened;
  const pureOpen = tracking.pureOpen && !pressed;
  const pure =
    pureOpen && !before.day.met && (after.day.met || after.day.number > before.day.number);
  const turbo =
    pressed && pursuitUnderWay(before.police.pursuit, tick)
      ? (before.police.pursuit?.start ?? null)
      : tracking.turbo;
  const turboEarned = getaway && turbo !== null && turbo === pursuit?.start;
  const cheese = line !== null && line.shown > CHEESE_SHOWN;

  // The close passes' three (spec 039 FR-007), from the race's own counts.
  const closeBefore = before.close;
  const closeAfter = after.close;
  const closes =
    closeBefore !== null && closeAfter !== null ? closeAfter.passes - closeBefore.passes : 0;
  const paint =
    closeBefore !== null && closeAfter !== null && closeAfter.nitros > closeBefore.nitros;
  let weave = tracking.weave;
  let weaving = false;
  if (closes > 0) {
    const recent = [...weave, ...new Array<number>(closes).fill(tick)].filter(
      (t) => tick - t <= WEAVE_TICKS,
    );
    weaving = recent.length >= WEAVE_NEEDED;
    weave = recent.slice(-(WEAVE_NEEDED - 1));
  }
  // A crash spoils the rest of the day, its own tick's close passes included.
  const steady = tracking.steady && !crashed;
  const closeDay = tracking.closeDay + closes;
  const nerves = steady && tracking.closeDay < NERVES_NEEDED && closeDay >= NERVES_NEEDED;
  // The chain of close passes (spec 052 FR-007): earned on the tick its links reach 6, also 5 to 7,
  // and also when a crash then ends the chain on that tick (the links are taken before the crash).
  const link = closeAfter !== null ? linkOnTick(closeAfter, after.tick) : 0;
  const needle = link >= NEEDLE_NEEDED && link - closes < NEEDLE_NEEDED;

  const completed = after.day.number > before.day.number;
  // The overtakes carried at the sunrise (spec 041 FR-006): a day turned with some, or with none.
  const carried = completed ? after.day.carried : 0;
  const roll = completed ? (carried > 0 ? tracking.roll + 1 : 0) : tracking.roll;
  const headStart = completed && carried >= HEAD_START_NEEDED;
  const onARoll = completed && tracking.roll < ROLL_NEEDED && roll >= ROLL_NEEDED;
  // The places (spec 042 FR-007): a place entered at the car; the fourth makes the grand tour, and
  // the city entered by night (the race's own time of day, never the debug offset) its lights.
  const place = placeHere(after);
  const entering = place !== tracking.place;
  const placesEntered =
    entering && !tracking.placesEntered.includes(place)
      ? [...tracking.placesEntered, place]
      : tracking.placesEntered;
  const grandTour =
    tracking.placesEntered.length < PLACES.length && placesEntered.length === PLACES.length;
  const cityLights = entering && place === 'city' && timeOfDay(tick).phase === 'night';
  const snowDone = snowOpen && tick === tracking.snow?.to;
  const fogDone = fogOpen && tick === tracking.fog?.to;
  // On the sunrise itself the next day has already begun, with its own target not met (plan D3).
  const met = !before.day.met && (after.day.met || completed);

  let earned = NOTHING;
  const more =
    getaway ||
    book ||
    convoy ||
    reader ||
    send ||
    pure ||
    cheese ||
    deal ||
    paint ||
    weaving ||
    nerves ||
    headStart ||
    onARoll ||
    grandTour ||
    cityLights ||
    needle;
  if (completed || snowDone || fogDone || met || hundred !== tracking.hundred || more) {
    const dayTick = tick - tracking.dayStart;
    earned = [
      ...(completed ? earnedByDays(after.day.number - 1) : NOTHING),
      ...(completed && clean ? (['cleanDay'] as const) : NOTHING),
      ...(snowDone ? (['snow'] as const) : NOTHING),
      ...(fogDone ? (['fog'] as const) : NOTHING),
      ...(hundred && !tracking.hundred ? (['overtakes100'] as const) : NOTHING),
      ...(met && dayTick < SUNSET_TICK ? (['beforeSunset'] as const) : NOTHING),
      ...(met && dayTick >= LAST_SECONDS_TICK ? (['lastSeconds'] as const) : NOTHING),
      ...(getaway ? (['cleanGetaway'] as const) : NOTHING),
      ...(book ? (['byTheBook'] as const) : NOTHING),
      ...(convoy ? (['emergencyConvoy'] as const) : NOTHING),
      ...(reader ? (['signalReader'] as const) : NOTHING),
      ...(send ? (['fullSend'] as const) : NOTHING),
      ...(pure ? (['pureEngine'] as const) : NOTHING),
      ...(turboEarned ? (['turboGetaway'] as const) : NOTHING),
      ...(cheese ? (['sayCheese'] as const) : NOTHING),
      ...(deal ? (['goodDeal'] as const) : NOTHING),
      ...(paint ? (['paintSaver'] as const) : NOTHING),
      ...(weaving ? (['weavingThrough'] as const) : NOTHING),
      ...(nerves ? (['nervesOfSteel'] as const) : NOTHING),
      ...(headStart ? (['headStart'] as const) : NOTHING),
      ...(onARoll ? (['onARoll'] as const) : NOTHING),
      ...(grandTour ? (['grandTour'] as const) : NOTHING),
      ...(cityLights ? (['cityLights'] as const) : NOTHING),
      ...(needle ? (['threadTheNeedle'] as const) : NOTHING),
    ];
  }

  // At a sunrise the day's roles start again, after the sunrise tick's own passes (spec 027 FR-001).
  const race = {
    hundred,
    traps,
    radarNitros,
    signals,
    crashFree,
    burst,
    turbo,
    weave,
    roll,
    place,
    placesEntered,
  };
  if (tick % DAY_TICKS === 0) return { tracking: { ...trackRace(after), ...race }, earned };
  const same =
    clean === tracking.clean &&
    snowOpen === tracking.snowOpen &&
    fogOpen === tracking.fogOpen &&
    hundred === tracking.hundred &&
    traps === tracking.traps &&
    radarNitros === tracking.radarNitros &&
    roles === tracking.roles &&
    signals === tracking.signals &&
    crashFree === tracking.crashFree &&
    burst === tracking.burst &&
    pureOpen === tracking.pureOpen &&
    turbo === tracking.turbo &&
    weave === tracking.weave &&
    closeDay === tracking.closeDay &&
    steady === tracking.steady &&
    roll === tracking.roll &&
    place === tracking.place &&
    placesEntered === tracking.placesEntered;
  return {
    tracking: same
      ? tracking
      : { ...tracking, clean, snowOpen, fogOpen, roles, pureOpen, closeDay, steady, ...race },
    earned,
  };
}
