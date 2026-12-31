/**
 * Races driven to their first bust with the pursuer stepped as `src/loop.ts` steps it (spec 030's
 * sweep), and the arrest scene stepped through with FR-001's and FR-002's checks, and spec 054's
 * overlap measure and FR-006's checks on the moved vehicles.
 */
import { DAY_TICKS } from '../../src/core/day-clock';
import { TRAP_ID, isTrapId, trapOf, trapVehicle } from '../../src/core/police';
import { createRace, stepRace, type InputCommand, type RaceState } from '../../src/core/race';
import { createRoadPath, curvatureAt } from '../../src/core/road-path';
import { trafficBetween, type Vehicle } from '../../src/core/traffic';
import { bustCar, startArrest, stepArrest, type ArrestState } from '../../src/render/arrest';
import {
  CAR_BOX,
  OVER_DEPTH,
  SCENE_SPAN,
  deepestOverlap,
  overlapDepth,
  sceneTraffic,
  type TrafficState,
} from '../../src/render/arrest-traffic';
import {
  MAX_ACROSS_STEP,
  MAX_ALONG_STEP,
  MAX_SPEED_STEP,
  SHOULDER,
  officerPursuer,
  overlapsCar,
  startPursuer,
  stepPursuer,
  type PursuerState,
} from '../../src/render/pursuer';
import { hitVehicle } from './pursuer-helpers';

/** A driving script: the command `since` ticks after the latest hit (null before any hit). */
export type Script = (since: number | null) => InputCommand;

const NONE: InputCommand = { steer: 0, brake: false };
const BRAKE: InputCommand = { steer: 0, brake: true };
const held =
  (from: number, to: number): Script =>
  (since) =>
    since !== null && since >= from && since < to ? BRAKE : NONE;
const steered =
  (steer: number): Script =>
  (since) =>
    since === null ? NONE : { steer: since < 40 ? steer : 0, brake: true };

/** The Context's nine scripts, applied from the tick after each hit. */
export const SCRIPTS: Readonly<Record<string, Script>> = {
  none: () => NONE,
  brake15: held(0, 15),
  brake30: held(0, 30),
  brake45: held(0, 45),
  brake90: held(0, 90),
  brake30to150: held(30, 150),
  brakeToBust: held(0, Infinity),
  brakeLeft: steered(-8),
  brakeRight: steered(8),
};

const carOf = (race: RaceState) => ({
  distance: race.car.distance,
  offset: race.car.offset,
  speed: race.car.speed,
});

/**
 * The race at its first bust within one race day, the race one tick before it, and the pursuer as
 * the loop stepped it.
 */
export function toBust(
  seed: number,
  script: Script,
  day = 1,
): { race: RaceState; before: RaceState; pursuer: PursuerState | null } | null {
  const path = createRoadPath(seed);
  let race = createRace(seed, day > 1 ? { path, startDay: day } : { path });
  let before = race;
  const last = race.tick + DAY_TICKS;
  let pursuer: PursuerState | null = null;
  while (race.result === null && race.tick < last) {
    const pursuit = race.police.pursuit;
    before = race;
    race = stepRace(race, script(pursuit === null ? null : race.tick - pursuit.start), path);
    if (race.result !== null) break;
    const now = race.police.pursuit;
    if (now !== null && now.start === race.tick) {
      pursuer = startPursuer(hitVehicle(race, now.vehicleId), carOf(race), now);
    } else if (pursuer !== null) {
      stepPursuer(pursuer, {
        tick: race.tick,
        car: carOf(race),
        pursuit: now,
        curvature: curvatureAt(path, pursuer.place),
      });
      if (!pursuer.shown) pursuer = null;
    }
  }
  // A bust by a trap's officer with no pursuit under way: the trap car is the pursuer (spec 031).
  if (race.result?.reason === 'busted') pursuer = officerPursuer(race) ?? pursuer;
  return race.result?.reason === 'busted' ? { race, before, pursuer } : null;
}

export type CrashKind = 'ahead' | 'side' | 'behind' | 'officer' | 'other';

/**
 * The kind of the busting crash (spec 054's Clarifications): side when the two stretches along the
 * road overlapped on the tick before the bust, else ahead or behind by where the vehicle was then;
 * officer when the officer was hit with no crash on the busting tick.
 */
export function crashKind(race: RaceState, before: RaceState): CrashKind {
  const last = race.crash.last;
  const crashed = last !== null && last.tick === race.tick;
  if (race.police.officerHit !== null && !crashed) return 'officer';
  if (!crashed || race.traffic === null) return 'other';
  const find = (tick: number, at: number): Vehicle | null => {
    if (isTrapId(last.vehicleId)) {
      const trap = trapOf(race.seed, last.vehicleId - TRAP_ID);
      return trap && trapVehicle(trap);
    }
    const near = trafficBetween(race.traffic!, tick, at - 40, at + 40);
    return near.find((v) => v.id === last.vehicleId) ?? null;
  };
  const v = find(before.tick, before.car.distance);
  if (v === null) return 'other';
  const reach = (CAR_BOX.length + v.length) / 2;
  if (Math.abs(before.car.distance - v.place) < reach - 1e-6) return 'side';
  return v.place >= before.car.distance ? 'ahead' : 'behind';
}

/** Spec 054's measure of one scene: ticks with a vehicle over 0.25 m into either car, and the deepest. */
export interface SceneMeasure {
  /** Ticks over 0.25 m, frame 0 included, and after frame 0. */
  readonly over: number;
  readonly overAfterFirst: number;
  readonly deepest: number;
  /** Ticks a moved vehicle is drawn into another vehicle by more than 0.25 m. */
  readonly intoVehicle: number;
}

/** Ticks a moved vehicle reaches into another drawn vehicle by more than 0.25 m: 1 or 0 for this tick. */
function intoVehicle(traffic: TrafficState): number {
  const t = traffic.traffic;
  for (let q = 0; q < traffic.movedCount; q++) {
    const i = traffic.order[q]!;
    if (traffic.d[i] === 0 && traffic.a[i] === 0) continue;
    const p = traffic.boxPlace[i]!;
    if (Number.isNaN(p)) continue;
    for (let j = 0; j < t.count; j++) {
      if (j === i || Number.isNaN(traffic.boxPlace[j]!)) continue;
      const depth = overlapDepth(
        p,
        traffic.boxOffset[i]!,
        t.lengths[i]!,
        t.widths[i]!,
        traffic.boxPlace[j]!,
        traffic.boxOffset[j]!,
        t.lengths[j]!,
        t.widths[j]!,
      );
      if (depth > OVER_DEPTH) return 1;
    }
  }
  return 0;
}

/**
 * The first broken FR-002 or FR-006 limit while the scene runs to its end, or null; the scene at its
 * end and spec 054's measure. With `traffic` false the scene runs without the traffic (spec 030's).
 */
export function playScene(
  race: RaceState,
  pursuer: PursuerState | null,
  traffic = true,
): { scene: ArrestState; broken: string | null; measure: SceneMeasure } {
  const read = traffic ? sceneTraffic(race, pursuer?.id ?? null) : null;
  const scene = startArrest(race.tick, bustCar(race), pursuer, read);
  const reach = Math.max(SHOULDER - 0.5, Math.abs(race.car.offset));
  let broken: string | null = null;
  const fail = (what: string) => (broken ??= `k ${scene.k}: ${what}`);
  let over = 0;
  let overAfterFirst = 0;
  let deepest = 0;
  let into = 0;
  const look = () => {
    if (scene.traffic === null) return;
    const depth = deepestOverlap(scene.traffic);
    deepest = Math.max(deepest, depth);
    if (depth > OVER_DEPTH) {
      over += 1;
      if (scene.k > 0) overAfterFirst += 1;
    }
    into += intoVehicle(scene.traffic);
    if (scene.traffic.broken !== null) fail(`traffic ${scene.traffic.broken}`);
  };
  look();
  while (!scene.over) {
    const car = { ...scene.car };
    const p = pursuer && { place: pursuer.place, offset: pursuer.offset, speed: pursuer.speed };
    stepArrest(scene);
    const c = scene.car;
    if (c.place < car.place || c.place - car.place > MAX_ALONG_STEP + 1e-9) fail('car along');
    if (Math.abs(c.offset - car.offset) > MAX_ACROSS_STEP + 1e-9) fail('car across');
    if (c.speed - car.speed > 0.15 + 1e-9 || car.speed - c.speed > 0.34 + 1e-9) fail('car speed');
    if (Math.abs(c.offset) > reach + 1e-9) fail('car shoulder');
    if (pursuer && p) {
      if (pursuer.place < p.place || pursuer.place - p.place > MAX_ALONG_STEP + 1e-9)
        fail('pursuer along');
      if (Math.abs(pursuer.offset - p.offset) > MAX_ACROSS_STEP + 1e-9) fail('pursuer across');
      if (Math.abs(pursuer.speed - p.speed) > MAX_SPEED_STEP + 1e-9) fail('pursuer speed');
      if (Math.abs(pursuer.offset) > SHOULDER + 1e-9) fail('pursuer shoulder');
      if (
        overlapsCar(pursuer.place, pursuer.offset, {
          distance: c.place,
          offset: c.offset,
          speed: 0,
        })
      )
        fail('overlap');
    }
    look();
  }
  if (scene.k > SCENE_SPAN - 1) fail('longer than 300 ticks');
  return { scene, broken, measure: { over, overAfterFirst, deepest, intoVehicle: into } };
}

/** FR-001's end: both stopped, the pursuer 6 to 8 m behind at the car's offset, the car on its shoulder. */
export function endsBehind(scene: ArrestState): boolean {
  const p = scene.pursuer;
  if (p === null) return true;
  const gap = scene.car.place - p.place;
  return (
    p.speed === 0 &&
    scene.car.speed === 0 &&
    gap >= 6 &&
    gap <= 8 &&
    Math.abs(p.offset - scene.car.offset) <= 0.3 &&
    Math.abs(Math.abs(scene.car.offset) - 6.5) < 1e-6
  );
}

/** One arrest of spec 054's sweep, measured. */
export interface SweepRow {
  readonly seed: number;
  readonly script: string;
  readonly day: number;
  readonly bust: number;
  readonly kind: CrashKind;
  /** The police car beside or ahead of the car at the bust (spec 030's roll past). */
  readonly policeAhead: boolean;
  readonly broken: string | null;
  readonly ends: boolean;
  readonly measure: SceneMeasure;
  readonly wait: number;
  readonly otherShoulder: boolean;
  readonly length: number;
}

/** The sweep's four scripts (spec 054's Clarifications). */
export const SWEEP_SCRIPTS = ['none', 'brake45', 'brake90', 'brakeRight'] as const;

let sweepRows: SweepRow[] | null = null;

/**
 * Spec 054 SC-001's sweep: the busts of seeds 1 to 160 on day 1 with the four scripts, and the
 * officer busts of seeds 1 to 80 on day 2 with the same scripts, each scene played with the traffic.
 * Computed once per test file.
 */
export function arrestSweep(): readonly SweepRow[] {
  if (sweepRows !== null) return sweepRows;
  const rows: SweepRow[] = [];
  for (const script of SWEEP_SCRIPTS) {
    for (const [day, seeds] of [
      [1, 160],
      [2, 80],
    ] as const) {
      for (let seed = 1; seed <= seeds; seed++) {
        const found = toBust(seed, SCRIPTS[script]!, day);
        if (found === null) continue;
        const kind = crashKind(found.race, found.before);
        if (day > 1 && kind !== 'officer') continue;
        const from = bustCar(found.race);
        const policeAhead =
          found.pursuer !== null && found.pursuer.place - found.race.car.distance > -4.2;
        const { scene, broken, measure } = playScene(found.race, found.pursuer);
        rows.push({
          seed,
          script,
          day,
          bust: found.race.tick,
          kind,
          policeAhead,
          broken,
          ends: endsBehind(scene),
          measure,
          wait: scene.wait,
          otherShoulder: scene.side !== (from.offset > 0 ? 1 : -1),
          length: scene.length,
        });
      }
    }
  }
  sweepRows = rows;
  return rows;
}
