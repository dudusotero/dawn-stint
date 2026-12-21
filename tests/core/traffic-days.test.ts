/** Spec 011 FR-002, FR-004, SC-003 and acceptance scenario US1-4: the traffic by day. */
import { describe, expect, it } from 'vitest';
import { DAY_TICKS } from '../../src/core/day-clock';
import { PACE_SPEED, meetingDay } from '../../src/core/difficulty';
import {
  SLOT_SPACING,
  extraVehicleAt,
  groupsOf,
  trafficBetween,
  trafficPlan,
  vehicleAt,
  type Vehicle,
} from '../../src/core/traffic';

const DAYS = 6;

/** The lanes a vehicle's footprint enters, one bit each (spec 025: a moving vehicle enters two). */
function lanesEntered(v: Vehicle): number {
  let mask = 0;
  for (let lane = 0; lane < 3; lane++) {
    const centre = (1 - lane) * 3.5;
    if (v.offset + v.width / 2 > centre - 1.75 && v.offset - v.width / 2 < centre + 1.75) {
      mask |= 1 << lane;
    }
  }
  return mask;
}
const LANES = [0, 1, 2] as const;

/** The vehicles a point at top speed from the start passes on each day 1 to `DAYS`. */
function passesPerDay(seed: number): number[] {
  const plan = trafficPlan(seed);
  const days = new Array<number>(DAYS).fill(0);
  const count = (vehicle: Vehicle | null): void => {
    if (vehicle === null) return;
    const day = meetingDay(vehicle.place, vehicle.speed);
    if (vehicle.place >= 0 && day <= DAYS) days[day - 1]! += 1;
  };
  const lastSlot = Math.ceil((DAYS * 180 * 20) / SLOT_SPACING) + 2;
  for (let slot = 0; slot <= lastSlot; slot++) {
    for (const lane of LANES) count(vehicleAt(plan, lane, slot, 0));
    count(extraVehicleAt(plan, slot, 0));
  }
  return days;
}

describe('the traffic by day (spec 011)', () => {
  it('passes 1.1, 1.2, 1.3 and 1.4 times day 1’s vehicles on days 2 to 5, and day 5’s on day 6 (SC-003)', () => {
    const totals = new Array<number>(DAYS).fill(0);
    for (let seed = 1; seed <= 100; seed++) {
      passesPerDay(seed).forEach((n, d) => (totals[d]! += n));
    }
    const ratios = totals.map((n) => n / totals[0]!);
    [1.1, 1.2, 1.3, 1.4, 1.4].forEach((expected, i) => {
      expect(Math.abs(ratios[i + 1]! - expected)).toBeLessThanOrEqual(0.05);
    });
  });

  it('keeps every lane rule and the way through on days 1 to 6 (FR-004, US1-4)', () => {
    let samples = 0;
    let wrongSpeed = 0;
    let overlaps = 0;
    let blocked = 0;
    for (let seed = 1; seed <= 10; seed++) {
      const plan = trafficPlan(seed);
      for (let tick = 0; tick <= DAYS * DAY_TICKS; tick += 10) {
        const pace = (PACE_SPEED * tick) / 60;
        const vehicles = trafficBetween(plan, tick, pace - 100, pace + 200);
        samples += 1;
        for (const [i, v] of vehicles.entries()) {
          // Spec 025: one speed per lane for every vehicle not on a lane change.
          if (v.change === null && v.speed !== plan.laneSpeeds[v.lane]) wrongSpeed += 1;
          for (const other of vehicles.slice(i + 1)) {
            const along = other.place - v.place - (v.length + other.length) / 2;
            const across = Math.abs(other.offset - v.offset) - (v.width + other.width) / 2;
            if (along < 0 && across < 0) overlaps += 1;
          }
        }
        for (const group of groupsOf(vehicles)) {
          if (group.reduce((mask, v) => mask | lanesEntered(v), 0) === 7) blocked += 1;
        }
      }
    }
    expect(samples).toBe(10 * (DAYS * 1080 + 1));
    expect({ wrongSpeed, overlaps, blocked }).toEqual({ wrongSpeed: 0, overlaps: 0, blocked: 0 });
  }, 30000);

  it('keeps every vehicle on the road at its lane’s speed at every sampled tick off a lane change (FR-002)', () => {
    const plan = trafficPlan(5);
    const seen = trafficBetween(plan, 4 * DAY_TICKS, 4 * 7200, 4 * 7200 + 600).filter(
      (v) => v.change === null,
    );
    expect(seen.some((v) => v.id >= 1 << 24)).toBe(true);
    for (let tick = 0; tick <= DAYS * DAY_TICKS; tick += 1200) {
      for (const v of seen) {
        const place = v.place + (v.speed * (tick - 4 * DAY_TICKS)) / 60;
        // A vehicle on a visit to the next lane (spec 025) is within its largest drift.
        const now = trafficBetween(plan, tick, place - 13, place + 13);
        const same = now.find((other) => other.id === v.id);
        expect(same?.lane).toBe(v.lane);
        if (same?.change === null) expect(same.place).toBeCloseTo(place, 6);
      }
    }
  });
});
