/**
 * Spec 031 FR-003, FR-006, SC-005 (US2 scenarios 1 to 4): every trap has an officer on the right
 * shoulder; a car whose footprint touches the officer's outside the protection is busted on that
 * tick, before that tick's contact, fine and sunrise; the officer is never solid.
 */
import { describe, expect, it } from 'vitest';
import { BARRIER_CONTACT, ROAD_EDGE } from '../../src/core/car';
import { DAY_TICKS } from '../../src/core/day-clock';
import { startDay } from '../../src/core/days';
import {
  OFFICER_BEFORE,
  OFFICER_OFFSET,
  OFFICER_SIZE,
  TRAP_ID,
  TRAP_OFFSET,
  officerOf,
  officersBetween,
  touchesOfficer,
  trapOf,
  trapVehicle,
  type Trap,
} from '../../src/core/police';
import { stepRace, type RaceState } from '../../src/core/race';
import { ROAD_LAYOUT, startCarPlace } from '../../src/core/road';
import { trafficBetween, trafficPlan, vehicleOffset } from '../../src/core/traffic';
import { NONE, placedRace } from './race-helpers';
import { runTrap } from './trap-seeds';

const CAR = startCarPlace(ROAD_LAYOUT);
const SEED = 5;
const TRAP = trapOf(SEED, 2) as Trap;
const OFFICER = officerOf(TRAP);

/** A tick of road day 2 with no vehicle within 30 m of the officer, out of the right lane too. */
function quietTick(): number {
  const plan = trafficPlan(SEED);
  for (let tick = DAY_TICKS; tick < 2 * DAY_TICKS; tick += 30) {
    const near = trafficBetween(plan, tick, OFFICER.place - 40, OFFICER.place + 20);
    if (near.every((v) => vehicleOffset(v) > -1.5)) return tick;
  }
  throw new Error('no quiet tick');
}
const QUIET = quietTick();

/** A race of `SEED` on day 2 with the car `before` metres before the officer at `offset`. */
function beforeOfficer(before: number, offset: number, speed: number): RaceState {
  const { race } = placedRace(SEED, QUIET, { distance: OFFICER.place - before, offset, speed });
  return { ...race, day: { ...startDay(2, 60), left: 40 } };
}
const PATH = placedRace(SEED, QUIET, { distance: 0, offset: 0, speed: 0 }).path;

describe('the officer (spec 031 FR-003)', () => {
  it('stands 4.0 m before the trap, 7.0 m right of the centre line, 0.8 × 0.8 m, wholly on the shoulder', () => {
    expect(OFFICER).toEqual({
      roadDay: 2,
      place: TRAP.place - OFFICER_BEFORE,
      offset: OFFICER_OFFSET,
      size: OFFICER_SIZE,
    });
    expect(OFFICER_OFFSET + OFFICER_SIZE / 2).toBeLessThan(-ROAD_EDGE);
    expect(OFFICER_OFFSET - OFFICER_SIZE / 2).toBeGreaterThan(-ROAD_LAYOUT.barrierOffset);
    // 1.5 m of shoulder between the officer and the parked car's rear.
    const rear = TRAP.place - trapVehicle(TRAP).length / 2;
    expect(rear - (OFFICER.place + OFFICER_SIZE / 2)).toBeCloseTo(1.5, 6);
    expect(TRAP_OFFSET).toBe(-6.5);
  });

  it('is the same for the same seed and road day, one per trap', () => {
    expect(officerOf(trapOf(SEED, 2) as Trap)).toEqual(OFFICER);
    for (let day = 2; day <= 6; day++) {
      const trap = trapOf(77, day) as Trap;
      expect(officersBetween(77, trap.place - 10, trap.place)).toEqual([officerOf(trap)]);
    }
  });

  it('is never touched by a car whose centre is in the lanes (SC-005, US2-2)', () => {
    for (let offset = -ROAD_EDGE; offset <= ROAD_EDGE; offset += 0.05) {
      for (let along = -5; along <= 5; along += 0.1) {
        expect(touchesOfficer({ distance: OFFICER.place + along, offset }, OFFICER)).toBe(false);
      }
    }
    // The first offset that touches: 5.625 m right of the centre line, on the shoulder.
    const reach = (CAR.width + OFFICER_SIZE) / 2;
    expect(
      touchesOfficer({ distance: OFFICER.place, offset: OFFICER_OFFSET + reach - 0.01 }, OFFICER),
    ).toBe(true);
    expect(
      touchesOfficer({ distance: OFFICER.place, offset: OFFICER_OFFSET + reach }, OFFICER),
    ).toBe(false);
  });

  it('lets a car in the lanes pass at every speed with no hit (US2-2)', () => {
    for (const offset of [-ROAD_EDGE, -4, 0, 3, ROAD_EDGE]) {
      for (const speed of [1, 10, 20, 30, 40]) {
        let race = beforeOfficer(10, offset, speed);
        while (race.car.distance < OFFICER.place + 6 && race.result === null) {
          race = stepRace(race, NONE, PATH);
          expect(race.police.officerHit).toBeNull();
        }
      }
    }
  });
});

describe('hitting the officer (spec 031 FR-006, US2 scenarios 1, 3 and 4)', () => {
  /** The race stepped with no key until the first tick the car touches the officer's footprint. */
  function toTouch(race: RaceState): { before: RaceState; after: RaceState } {
    let current = race;
    for (let i = 0; i < 600; i++) {
      const next = stepRace(current, NONE, PATH);
      if (touchesOfficer(next.car, OFFICER) || next.result !== null)
        return { before: current, after: next };
      current = next;
    }
    throw new Error('no touch');
  }

  it('busts a car on the shoulder on the touching tick, before its contact, fine and sunrise', () => {
    for (const offset of [-6.0, -6.5, -7.0, -BARRIER_CONTACT]) {
      for (const speed of [5, 20, 40]) {
        const { before, after } = toTouch(beforeOfficer(12, offset, speed));
        expect(after.tick).toBe(before.tick + 1);
        expect(after.result?.reason).toBe('busted');
        expect(after.result?.endTick).toBe(after.tick);
        expect(after.police.officerHit).toBe(2);
        // Nothing else of the tick: no crash, no count, no fine; the stepped car stays where it is.
        expect(after.crash).toBe(before.crash);
        expect(after.overtakes).toBe(before.overtakes);
        expect(after.day).toBe(before.day);
        expect(after.police.fines).toBe(before.police.fines);
        expect(touchesOfficer(after.car, OFFICER)).toBe(true);
        // An ended race no longer changes.
        expect(stepRace(after, NONE, PATH)).toBe(after);
      }
    }
  });

  it('busts the car also while a pursuit is under way', () => {
    const race = beforeOfficer(12, -6.5, 20);
    const pursuit = { vehicleId: 12345, start: race.tick - 100, end: race.tick + 800 };
    const chased = { ...race, police: { ...race.police, pursuit, outOfRace: [12345] } };
    const { after } = toTouch(chased);
    expect(after.result?.reason).toBe('busted');
    expect(after.police.officerHit).toBe(2);
    expect(after.police.pursuit).toEqual(pursuit);
  });

  it('busts the car on a sunrise tick before the day turns', () => {
    const race = beforeOfficer(0.5 + (CAR.length + OFFICER_SIZE) / 2, -6.5, 30);
    const sunrise = {
      ...race,
      tick: 2 * DAY_TICKS - 1,
      day: { ...startDay(2, 60), left: 0, met: true },
    };
    const after = stepRace(sunrise, NONE, PATH);
    expect(after.tick).toBe(2 * DAY_TICKS);
    expect(after.result?.reason).toBe('busted');
    expect(after.day?.number).toBe(2);
  });

  it('changes nothing within the 60 ticks of protection: the car passes through, never stopped (US2-3)', () => {
    const race = beforeOfficer(12, -6.5, 20);
    const crash = { ...race.crash, protectedUntil: race.tick + 200 };
    let protectedRace: RaceState = { ...race, crash };
    let touched = false;
    while (protectedRace.car.distance < OFFICER.place + 4) {
      const next = stepRace(protectedRace, NONE, PATH);
      if (touchesOfficer(next.car, OFFICER)) touched = true;
      expect(next.result).toBeNull();
      expect(next.police.officerHit).toBeNull();
      // Not solid: the car goes on at its own speed.
      expect(next.car.distance).toBeGreaterThan(protectedRace.car.distance);
      protectedRace = next;
    }
    expect(touched).toBe(true);
  });

  it('starts a pursuit when the car touches only the parked car (US2-4)', () => {
    const reach = (CAR.length + trapVehicle(TRAP).length) / 2;
    const race = beforeOfficer(OFFICER_BEFORE - reach - 0.1 + 0.2, -5.0, 20);
    let current = race;
    for (let i = 0; i < 60 && current.crash.last === null; i++) {
      current = stepRace(current, NONE, PATH);
      expect(current.police.officerHit).toBeNull();
    }
    expect(current.crash.last?.vehicleId).toBe(TRAP_ID + 2);
    expect(current.police.pursuit?.vehicleId).toBe(TRAP_ID + 2);
    expect(current.result).toBeNull();
  });

  it('seed 5 from day 2 with no key is busted by its officer at 12 999 (pinned, tests/core/trap-seeds.ts; spec 048 moved it from 13 040)', () => {
    const run = runTrap(5, 'none');
    expect(run.officerHit).toBe(2);
    expect(run.end).toBe(12_999);
    expect(run.race.result?.reason).toBe('busted');
    expect(run.pursuitStart).toBeNull();
  });

  it('seed 52 from day 2 with no key hits only the trap car at 17 092 and is not busted by its officer (pinned; spec 048 moved it from seed 1 at 17 357)', () => {
    const run = runTrap(52, 'none');
    expect(run.pursuitStart).toBe(17_092);
    expect(run.pursuitVehicle).toBe(TRAP_ID + 2);
    expect(run.officerHit).toBeNull();
  });
});
