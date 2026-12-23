import { describe, expect, it } from 'vitest';
import { DAY_TICKS } from '../../src/core/day-clock';
import { startDay } from '../../src/core/days';
import { DAY_DISTANCE } from '../../src/core/difficulty';
import {
  FINE,
  SIGN_BEFORE,
  TRAP_ID,
  TRAP_OFFSET,
  createPoliceState,
  fineTraps,
  trapOf,
  trapVehicle,
  trapsBetween,
  type Trap,
} from '../../src/core/police';
import { stepRace, type RaceState } from '../../src/core/race';
import { dayStretches } from '../../src/core/weather';
import { ROAD_LAYOUT, startCarPlace } from '../../src/core/road';
import type { RoadPath } from '../../src/core/road-path';
import { trafficBetween, trafficPlan, vehicleOffset } from '../../src/core/traffic';
import { NONE, placedRace } from './race-helpers';

const CAR = startCarPlace(ROAD_LAYOUT);
const SEED = 5;

/** A trap of `SEED` (road day 2, 7 928 m; research R3). */
const TRAP = trapOf(SEED, 2) as Trap;

/** A tick of road day 2's clock day when the middle lane is clear within 20 m of the trap's place. */
function quietTick(trap: Trap): number {
  const plan = trafficPlan(SEED);
  for (let tick = DAY_TICKS; tick < 2 * DAY_TICKS; tick += 30) {
    const near = trafficBetween(plan, tick, trap.place - 20, trap.place + 20);
    if (near.every((v) => Math.abs(vehicleOffset(v)) > 3.5)) return tick;
  }
  throw new Error('no quiet tick');
}

/** A race of `SEED` on day 2 with the car `before` metres before the trap, in the middle lane. */
function beforeTrap(
  speed: number,
  options: { before?: number; offset?: number; left?: number; met?: boolean } = {},
): { race: RaceState; path: RoadPath } {
  const tick = quietTick(TRAP);
  const placed = placedRace(SEED, tick, {
    distance: TRAP.place - (options.before ?? 0.05),
    offset: options.offset ?? 0,
    speed,
  });
  const day = startDay(2, 60);
  const left = options.left ?? 40;
  return {
    race: { ...placed.race, day: { ...day, left, met: options.met ?? left === 0 } },
    path: placed.path,
  };
}

describe('where the traps stand (spec 026 FR-005, SC-002)', () => {
  it('puts none on road day 1 and one on every later road day, 600 to 4 200 m in, the sign 300 m before (seeds 1 to 100, road days 1 to 20)', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const all = trapsBetween(seed, 0, 20 * DAY_DISTANCE);
      expect(all.map((t) => t.roadDay)).toEqual(Array.from({ length: 19 }, (_, i) => i + 2));
      expect(trapOf(seed, 1)).toBeNull();
      for (const trap of all) {
        const into = trap.place - (trap.roadDay - 1) * DAY_DISTANCE;
        expect(into).toBeGreaterThanOrEqual(600);
        expect(into).toBeLessThanOrEqual(4200);
        expect(trap.signPlace).toBe(trap.place - SIGN_BEFORE);
        expect(trap.limit).toBe(120);
        // A function of the seed and the road day alone: every drive, every player, the same.
        expect(trapOf(seed, trap.roadDay)).toEqual(trap);
      }
    }
  });

  it('stands where Web QA meets it: seed 5 early in road day 2, seed 42 late, in its fog (research R3)', () => {
    expect(trapOf(5, 2)).toEqual({ roadDay: 2, place: 7928, signPlace: 7628, limit: 120 });
    expect(trapOf(42, 2)).toEqual({ roadDay: 2, place: 10926, signPlace: 10626, limit: 120 });
    expect(dayStretches(42, 2).fog).toMatchObject({ start: 137, end: 158 });
  });

  it('lists a trap once when the road is cut in pieces', () => {
    const traps: Trap[] = [];
    for (let d = 0; d < 5 * DAY_DISTANCE; d += 0.7) traps.push(...trapsBetween(SEED, d, d + 0.7));
    expect(traps).toEqual(trapsBetween(SEED, 0, 5 * DAY_DISTANCE + 0.7));
  });

  it('parks the trap car on the right shoulder, beyond the reach of every traffic vehicle (seeds 1 to 20)', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const plan = trafficPlan(seed);
      for (let roadDay = 2; roadDay <= 5; roadDay++) {
        const car = trapVehicle(trapOf(seed, roadDay) as Trap);
        expect(car).toMatchObject({ id: TRAP_ID + roadDay, offset: TRAP_OFFSET, speed: 0 });
        const inner = Math.abs(TRAP_OFFSET) - car.width / 2;
        for (let tick = 0; tick < 6 * DAY_TICKS; tick += 90) {
          for (const v of trafficBetween(plan, tick, car.place - 20, car.place + 20)) {
            expect(Math.abs(vehicleOffset(v)) + v.width / 2).toBeLessThan(inner);
          }
        }
      }
    }
  }, 60_000);
});

describe('the fine (spec 026 FR-006, US2 scenarios 3 and 4)', () => {
  const day = { ...startDay(2, 60), left: 40 };

  it('fines a passing shown as 121 km/h and never one shown as 120', () => {
    const police = createPoliceState();
    const from = TRAP.place - 0.5;
    const shown120 = fineTraps(police, day, SEED, from, TRAP.place, 24.09, 100);
    expect(shown120.day).toBe(day);
    expect(shown120.police).toBe(police);
    const shown121 = fineTraps(police, day, SEED, from, TRAP.place, 24.1, 100);
    expect(shown121.day?.left).toBe(40 + FINE);
    expect(shown121.police).toEqual({
      pursuit: null,
      fines: 1,
      lastFine: { tick: 100, roadDay: 2, added: 10 },
      outOfRace: [],
    });
  });

  it('never raises the overtakes left above the target, and never fines a met day', () => {
    const near = fineTraps(
      createPoliceState(),
      { ...day, left: 72 },
      SEED,
      TRAP.place - 1,
      TRAP.place,
      30,
      7,
    );
    expect(near.day?.left).toBe(75);
    expect(near.police.lastFine?.added).toBe(3);
    const met = { ...day, left: 0, met: true };
    const none = fineTraps(createPoliceState(), met, SEED, TRAP.place - 1, TRAP.place, 40, 7);
    expect(none.day).toBe(met);
    expect(none.police.fines).toBe(0);
  });

  it('adds 10 left on the passing tick of a race above 120 km/h shown, in the middle lane', () => {
    const { race, path } = beforeTrap(24);
    const after = stepRace(race, NONE, path);
    expect(after.car.distance).toBeGreaterThanOrEqual(TRAP.place);
    expect(Math.round(after.car.speed * 5)).toBe(121);
    expect(after.day?.left).toBe(50);
    expect(after.police.fines).toBe(1);
    expect(after.police.lastFine).toEqual({ tick: after.tick, roadDay: 2, added: 10 });
  });

  it('changes nothing at 120 km/h shown or less', () => {
    const { race, path } = beforeTrap(23.9);
    const after = stepRace(race, NONE, path);
    expect(after.car.distance).toBeGreaterThanOrEqual(TRAP.place);
    expect(Math.round(after.car.speed * 5)).toBe(120);
    expect(after.day?.left).toBe(40);
    expect(after.police).toEqual(race.police);
  });

  it('fines each trap at most once, and the trap car never enters the count', () => {
    // On the left shoulder, out of every lane's reach, from 30 m before the trap.
    const placed = beforeTrap(40, { before: 30, offset: 6.5 });
    const { path } = placed;
    let { race } = placed;
    for (let i = 0; i < 600; i++) {
      race = stepRace(race, NONE, path);
      for (const [id] of race.overtakes.sides) expect(id).toBeLessThan(TRAP_ID);
    }
    expect(race.car.distance).toBeGreaterThan(TRAP.place + 100);
    expect(race.crash.last).toBeNull();
    expect(race.police.fines).toBe(1);
    expect(race.police.lastFine?.roadDay).toBe(2);
  });

  it('crashes into the trap car as into a police car: a pursuit starts', () => {
    const reach = (CAR.length + trapVehicle(TRAP).length) / 2;
    const { race, path } = beforeTrap(20, { before: reach + 0.1, offset: TRAP_OFFSET });
    const after = stepRace(race, NONE, path);
    expect(after.crash.last?.vehicleId).toBe(TRAP_ID + 2);
    expect(after.police.pursuit).toEqual({
      vehicleId: TRAP_ID + 2,
      start: after.tick,
      end: after.tick + 900,
    });
    // Pushed aside toward the road, never held behind the parked car (review of PR #122).
    expect(after.car.offset).toBeCloseTo(
      TRAP_OFFSET + (CAR.width + trapVehicle(TRAP).width) / 2 + 0.3,
    );
  });

  it('lets a square hit on the trap car from the shoulder drive on past it, no bust after the protection (review of PR #122: seed 5, day 2)', () => {
    for (const offset of [TRAP_OFFSET, -7.4, -5.6]) {
      const placed = beforeTrap(30, { before: 40, offset });
      const { path } = placed;
      let race = placed.race;
      let crashes = 0;
      // Before the fix the car was held 4.02 m behind the parked car and busted 60 ticks after the hit.
      while (race.car.distance < TRAP.place + 30) {
        const next = stepRace(race, NONE, path);
        if (next.crash.last !== race.crash.last) crashes++;
        race = next;
        expect(race.result).toBeNull();
      }
      expect(crashes).toBe(1);
      expect(race.crash.last?.vehicleId).toBe(TRAP_ID + 2);
      expect(race.police.pursuit?.vehicleId).toBe(TRAP_ID + 2);
      expect(race.tick).toBeGreaterThan((race.crash.last?.protectedUntil ?? 0) + 30);
    }
  });
});
