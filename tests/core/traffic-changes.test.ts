/**
 * Spec 025: cars and vans signal and change lanes. SC-001 to SC-004 and the acceptance scenarios of
 * User Stories 1 and 2, on the rules alone.
 */
import { describe, expect, it } from 'vitest';
import { DAYS, NONE, WINDOWS_PER_DAY, countedChanges, vehicleOf } from './lane-change-helpers';
import { BARRIER_CONTACT, TOP_SPEED } from '../../src/core/car';
import { footprintsOverlap } from '../../src/core/contact';
import { DAY_TICKS } from '../../src/core/day-clock';
import { PACE_SPEED } from '../../src/core/difficulty';
import { PHASE_AT, VISIT_TICKS } from '../../src/core/lane-change';
import { createOvertakes, updateOvertakes } from '../../src/core/overtakes';
import { createRace, stepRace, type RaceState } from '../../src/core/race';
import { ROAD_LAYOUT, laneCentre } from '../../src/core/road';
import { createRoadPath, headingAt } from '../../src/core/road-path';
import {
  CHANGE_WINDOW_TICKS,
  changesInWindow,
  forgetLaneChanges,
  groupsOf,
  trafficBetween,
  trafficPlan,
  type PlannedChange,
  type TrafficPlan,
  type Vehicle,
} from '../../src/core/traffic';

/** The lanes a footprint enters, one bit each. */
function lanesEntered(v: Vehicle): number {
  let mask = 0;
  for (let lane = 0; lane < 3; lane++) {
    const centre = laneCentre(ROAD_LAYOUT, lane);
    if (v.offset + v.width / 2 > centre - 1.75 && v.offset - v.width / 2 < centre + 1.75) {
      mask |= 1 << lane;
    }
  }
  return mask;
}

describe('lane changes over seeds (spec 025)', () => {
  it('changes nothing on day 1 over seeds 1 to 100 (SC-001, US1-1)', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const plan = trafficPlan(seed);
      for (let w = 0; w < WINDOWS_PER_DAY; w++) {
        expect(changesInWindow(plan, w, -1000, 9000)).toEqual([]);
      }
      for (let tick = 0; tick <= DAY_TICKS; tick += 1200) {
        const pace = (PACE_SPEED * tick) / 60;
        for (const v of trafficBetween(plan, tick, pace - 400, pace + 400)) {
          expect(v.change).toBeNull();
          expect(v.offset).toBe(laneCentre(ROAD_LAYOUT, v.lane));
        }
      }
    }
  });

  it('gives the same changes whatever was asked before (SC-001, FR-005)', () => {
    const seed = 4;
    const ticks = Array.from({ length: 40 }, (_, i) => DAY_TICKS + i * 1499);
    const read = (order: readonly number[]) => {
      forgetLaneChanges();
      const plan = trafficPlan(seed);
      const seen = new Map<number, string>();
      for (const tick of order) {
        const pace = (PACE_SPEED * tick) / 60;
        seen.set(tick, JSON.stringify(trafficBetween(plan, tick, pace - 300, pace + 300)));
      }
      return [...seen.entries()].sort((a, b) => a[0] - b[0]);
    };
    const forward = read(ticks);
    const backward = read([...ticks].reverse());
    const shuffled = read(ticks.map((_, i) => ticks[(i * 17) % ticks.length]!));
    expect(backward).toEqual(forward);
    expect(shuffled).toEqual(forward);
    expect(forward.some(([, text]) => text.includes('"phase"'))).toBe(true);
  });

  it('never traps: no overlap, 8 m beside a changing vehicle, a way through (SC-003, US1-4)', () => {
    let overlaps = 0;
    let close = 0;
    let blocked = 0;
    let smallest = Infinity;
    for (let seed = 1; seed <= 20; seed++) {
      const plan = trafficPlan(seed);
      for (let tick = 0; tick <= DAYS * DAY_TICKS; tick += 6) {
        const pace = (PACE_SPEED * tick) / 60;
        const vehicles = trafficBetween(plan, tick, pace - 400, pace + 400);
        for (let i = 0; i < vehicles.length; i++) {
          const a = vehicles[i]!;
          if (a.change !== null) {
            expect(a.kind).not.toBe('truck');
            expect(a.id).not.toBe(4); // the middle lane's start vehicle (slot 1)
          }
          for (let j = i + 1; j < vehicles.length; j++) {
            const b = vehicles[j]!;
            const along = b.place - a.place - (a.length + b.length) / 2;
            if (along > 20) break;
            const across = Math.abs(a.offset - b.offset) - (a.width + b.width) / 2;
            if (along < 0 && across < 0) overlaps += 1;
            if ((a.change !== null || b.change !== null) && across < 0.3) {
              smallest = Math.min(smallest, along);
              if (along < 8) close += 1;
            }
          }
        }
        for (const group of groupsOf(vehicles)) {
          if (group.reduce((mask, v) => mask | lanesEntered(v), 0) === 7) blocked += 1;
        }
      }
    }
    expect({ overlaps, close, blocked }).toEqual({ overlaps: 0, close: 0, blocked: 0 });
    expect(smallest).toBeGreaterThanOrEqual(8);
  }, 120000);

  it('signals 90 ticks before each move, moves in 60 and keeps a gradual speed (SC-003, US1-2)', () => {
    let visits = 0;
    const wrong = { start: 0, lane: 0, signal: 0, place: 0, jump: 0, pace: 0, end: 0 };
    for (let seed = 1; seed <= 20; seed++) {
      const plan = trafficPlan(seed);
      for (const list of countedChanges(plan)) {
        for (const c of list) {
          visits += 1;
          if (Math.abs(c.to - c.from) !== 1 || c.start <= DAY_TICKS) wrong.start += 1;
          const own = laneCentre(ROAD_LAYOUT, c.from);
          const next = laneCentre(ROAD_LAYOUT, c.to);
          const side = c.to < c.from ? 'left' : 'right';
          const back = side === 'left' ? 'right' : 'left';
          let before = vehicleOf(plan, c, c.start - 1);
          if (before.change !== null) wrong.start += 1;
          for (let t = 0; t <= VISIT_TICKS; t++) {
            const v = vehicleOf(plan, c, c.start + t);
            if (v.kind === 'truck' || v.lane !== c.from) wrong.lane += 1;
            const signalling =
              t >= PHASE_AT.signal && t < PHASE_AT.ride
                ? side
                : t >= PHASE_AT.signalBack && t < PHASE_AT.easingBack
                  ? back
                  : null;
            if ((v.change?.signal ?? null) !== signalling) wrong.signal += 1;
            // No move before its 90 ticks of signal; at the next lane's centre 60 ticks later.
            if ((t <= PHASE_AT.move || t >= PHASE_AT.easingBack) && v.offset !== own) {
              wrong.place += 1;
            }
            if (t >= PHASE_AT.ride && t <= PHASE_AT.moveBack && Math.abs(v.offset - next) > 1e-9) {
              wrong.place += 1;
            }
            if (Math.abs(v.speed - before.speed) > 0.1 || v.speed >= TOP_SPEED) wrong.jump += 1;
            const inRamp =
              (t >= PHASE_AT.move && t < PHASE_AT.move + 120) ||
              (t >= PHASE_AT.moveBack && t < PHASE_AT.moveBack + 120);
            const lane = t >= PHASE_AT.ride && t < PHASE_AT.moveBack ? c.to : c.from;
            if (!inRamp && Math.abs(v.speed - plan.laneSpeeds[lane]) > 2.5) wrong.pace += 1;
            before = v;
          }
          // Back at its own place, lane and speed at the end.
          const after = vehicleOf(plan, c, c.start + VISIT_TICKS);
          if (after.change !== null || after.speed !== plan.laneSpeeds[c.from]) wrong.end += 1;
        }
      }
    }
    expect(wrong).toEqual({ start: 0, lane: 0, signal: 0, place: 0, jump: 0, pace: 0, end: 0 });
    expect(visits).toBeGreaterThan(1000);
  }, 120000);
});

/** Visits of day 5 for seed `seed`, with their vehicle's own lane and the visited one. */
function dayFiveChanges(seed: number): { plan: TrafficPlan; changes: PlannedChange[] } {
  const plan = trafficPlan(seed);
  const changes: PlannedChange[] = [];
  for (let w = 4 * WINDOWS_PER_DAY; w < 5 * WINDOWS_PER_DAY; w++) {
    const pace = (PACE_SPEED * w * CHANGE_WINDOW_TICKS) / 60;
    changes.push(...changesInWindow(plan, w, pace - 400, pace + 800));
  }
  return { plan, changes };
}

/** A race of `seed` at `tick` with the car at `car`'s place, heading along the road. */
function raceAt(
  seed: number,
  tick: number,
  car: { distance: number; offset: number; speed: number },
): { race: RaceState; path: ReturnType<typeof createRoadPath> } {
  const path = createRoadPath(seed);
  const start = createRace(seed, { target: 1 });
  const race: RaceState = {
    ...start,
    tick,
    car: { ...start.car, ...car, heading: headingAt(path, car.distance) },
    overtakes: createOvertakes([], car),
  };
  return { race, path };
}

describe('a change is fair and counts like the rest (spec 025 US2, SC-004)', () => {
  it('a car that runs into a vehicle that has moved into its lane crashes (US2-1)', () => {
    let found = 0;
    for (let seed = 1; seed <= 5 && found < 3; seed++) {
      const { plan, changes } = dayFiveChanges(seed);
      for (const c of changes) {
        const tick = c.start + PHASE_AT.ride + 30;
        const v = vehicleOf(plan, c, tick);
        const lane = laneCentre(ROAD_LAYOUT, c.to);
        const at = { distance: v.place - 14, offset: lane, speed: TOP_SPEED };
        // Only the changing vehicle within reach, so the crash is with it.
        const others = trafficBetween(plan, tick, at.distance - 20, at.distance + 40).filter(
          (o) => o.id !== v.id && Math.abs(o.offset - lane) < 3.5,
        );
        if (others.length > 0) continue;
        const made = raceAt(seed, tick, at);
        const { path } = made;
        let { race } = made;
        for (let i = 0; i < 90 && race.crash.last === null; i++) race = stepRace(race, NONE, path);
        expect(race.crash.last?.vehicleId).toBe(v.id);
        expect(race.car.speed).toBeLessThanOrEqual(0.3 * TOP_SPEED);
        found += 1;
        if (found >= 3) break;
      }
    }
    expect(found).toBe(3);
  });

  it('a car alongside a vehicle that moves toward it is pushed aside, never overlapping or past the barrier (US2-2)', () => {
    let found = 0;
    for (let seed = 1; seed <= 12 && found < 4; seed++) {
      const { plan, changes } = dayFiveChanges(seed);
      for (const c of changes) {
        const tick = c.start + PHASE_AT.move;
        const v = vehicleOf(plan, c, tick);
        const lane = laneCentre(ROAD_LAYOUT, c.to);
        const at = { distance: v.place, offset: lane, speed: v.speed };
        const others = trafficBetween(plan, tick, at.distance - 30, at.distance + 30).filter(
          (o) => o.id !== v.id,
        );
        if (others.length > 0) continue;
        const made = raceAt(seed, tick, at);
        const { path } = made;
        let { race } = made;
        const startOffset = race.car.offset;
        let touched = false;
        for (let i = 0; i < 60; i++) {
          race = stepRace(race, NONE, path);
          const now = vehicleOf(plan, c, race.tick);
          expect(footprintsOverlap(race.car, now)).toBe(false);
          expect(Math.abs(race.car.offset)).toBeLessThanOrEqual(BARRIER_CONTACT);
          if (race.crash.last?.vehicleId === v.id) touched = true;
        }
        expect(touched).toBe(true);
        // Pushed away from the side the vehicle came from.
        const away = Math.sign(lane - laneCentre(ROAD_LAYOUT, c.from));
        expect((race.car.offset - startOffset) * away).toBeGreaterThan(0);
        found += 1;
        if (found >= 4) break;
      }
    }
    expect(found).toBe(4);
  });

  it('a vehicle passed during its visit counts one overtake, and one only (US2-3)', () => {
    const { plan, changes } = dayFiveChanges(2);
    let checked = 0;
    for (const c of changes.slice(0, 10)) {
      // The car passes it at top speed while it rides in the visited lane.
      const passAt = c.start + PHASE_AT.ride + 100;
      const v = vehicleOf(plan, c, passAt);
      const tick0 = passAt - 60;
      let car = { distance: vehicleOf(plan, c, tick0).place - 25 };
      let state = createOvertakes([vehicleOf(plan, c, tick0)], car);
      for (let tick = tick0 + 1; tick <= tick0 + 180; tick++) {
        car = { distance: car.distance + TOP_SPEED / 60 };
        state = updateOvertakes(state, [vehicleOf(plan, c, tick)], car);
      }
      expect(vehicleOf(plan, c, passAt + 60).change?.phase).not.toBeUndefined();
      expect(v.change).not.toBeNull();
      expect(state).toMatchObject({ count: 1, passes: 1, passedBy: 0 });
      checked += 1;
    }
    expect(checked).toBeGreaterThan(0);
  });
});
