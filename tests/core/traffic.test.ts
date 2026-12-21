import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { TOP_SPEED } from '../../src/core/car';
import { createRace, stepRace } from '../../src/core/race';
import { ROAD_LAYOUT, laneCentre, startCarPlace } from '../../src/core/road';
import { createRoadPath } from '../../src/core/road-path';
import {
  VEHICLE_SIZE,
  groupsOf,
  trafficBetween,
  trafficPlan,
  vehicleAt,
  vehicleOffset,
  type Vehicle,
} from '../../src/core/traffic';

const CAR = startCarPlace(ROAD_LAYOUT);
const HALF_CAR = CAR.length / 2;
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const DAY_TICKS = 10800;

/** The place a car held at top speed from tick 0 would be. */
function topSpeedPlace(tick: number): number {
  return (TOP_SPEED * tick) / 60;
}

function sample(seed: number, tick: number): Vehicle[] {
  const at = topSpeedPlace(tick);
  return trafficBetween(trafficPlan(seed), tick, at - 600, at + 5600);
}

describe('traffic over a race day (SC-002)', () => {
  it('keeps every rule at every 10th tick of seeds 1 to 10', { timeout: 120000 }, () => {
    const problems: string[] = [];
    const check = (ok: boolean, what: string) => {
      if (!ok && problems.length < 20) problems.push(what);
    };
    for (const seed of SEEDS) {
      const plan = trafficPlan(seed);
      const [left, middle, right] = plan.laneSpeeds;
      check(left > middle && middle > right, `seed ${seed}: lane speeds`);
      const lanes = new Map<number, number>();
      const gaps = new Map<string, number>();
      const kinds = new Set<string>();
      for (let tick = 0; tick <= DAY_TICKS; tick += 10) {
        const vehicles = sample(seed, tick);
        const byLane: Vehicle[][] = [[], [], []];
        for (const v of vehicles) {
          const where = `seed ${seed} tick ${tick} vehicle ${v.id}`;
          kinds.add(v.kind);
          const lane = lanes.get(v.id);
          if (lane === undefined) lanes.set(v.id, v.lane);
          else check(v.lane === lane, `${where}: lane changed`);
          check(vehicleOffset(v) === laneCentre(ROAD_LAYOUT, v.lane), `${where}: off centre`);
          check(v.speed === plan.laneSpeeds[v.lane], `${where}: speed`);
          if (v.kind === 'truck') {
            check(v.lane === 2 && v.speed >= 16 && v.speed <= 22, `${where}: truck`);
          } else {
            check(v.speed >= 20 && v.speed <= 30, `${where}: car or van speed`);
          }
          check(v.length === VEHICLE_SIZE[v.kind].length, `${where}: length`);
          (byLane[v.lane] as Vehicle[]).push(v);
        }
        for (const lane of byLane) {
          for (let i = 1; i < lane.length; i++) {
            const a = lane[i - 1] as Vehicle;
            const b = lane[i] as Vehicle;
            const gap = b.place - b.length / 2 - (a.place + a.length / 2);
            check(gap >= 2 * CAR.length, `seed ${seed} tick ${tick}: gap ${gap}`);
            const key = `${a.id}:${b.id}`;
            const seen = gaps.get(key);
            if (seen === undefined) gaps.set(key, gap);
            else check(Math.abs(gap - seen) < 1e-6, `seed ${seed} tick ${tick}: gap changed`);
          }
        }
        for (const group of groupsOf(vehicles)) {
          const count = new Set(group.map((v) => v.lane)).size;
          check(count <= 2, `seed ${seed} tick ${tick}: group of three lanes`);
        }
        const at = topSpeedPlace(tick);
        const ahead = vehicles.filter((v) => v.place >= at && v.place < at + 5000).length / 5;
        check(ahead >= 32 && ahead <= 50, `seed ${seed} tick ${tick}: density ${ahead}`);
      }
      check(kinds.size === 3, `seed ${seed}: kinds ${[...kinds].join()}`);
    }
    expect(problems).toEqual([]);
  });

  it('makes trucks at least 1.5 car lengths and longer than every car and van', () => {
    expect(VEHICLE_SIZE.truck.length).toBeGreaterThanOrEqual(1.5 * CAR.length);
    expect(VEHICLE_SIZE.truck.length).toBeGreaterThan(VEHICLE_SIZE.car.length);
    expect(VEHICLE_SIZE.truck.length).toBeGreaterThan(VEHICLE_SIZE.van.length);
  });

  it('finds a group of three lanes when one is built by hand', () => {
    const v = (id: number, lane: 0 | 1 | 2, place: number): Vehicle => ({
      id,
      kind: 'car',
      lane,
      place,
      offset: (1 - lane) * 3.5,
      speed: 20,
      length: 4.2,
      width: 2.1,
      change: null,
    });
    // Staggered: a free lane at every point, but no way through.
    const groups = groupsOf([v(1, 0, 3), v(2, 1, 0), v(3, 2, -3), v(4, 1, 30)]);
    expect(groups.map((g) => g.map((x) => x.id))).toEqual([[3, 2, 1], [4]]);
  });
});

describe('the start of a race (FR-002)', () => {
  it('clears 50 m ahead and puts a vehicle between 50 and 120 m ahead', () => {
    for (const seed of SEEDS) {
      const vehicles = trafficBetween(trafficPlan(seed), 0, -300, 300);
      const ahead = vehicles
        .filter((v) => v.place > 0)
        .map((v) => v.place - v.length / 2 - HALF_CAR);
      for (const gap of ahead) expect(gap).toBeGreaterThanOrEqual(50);
      expect(ahead.some((gap) => gap <= 120)).toBe(true);
      const slotOne = vehicleAt(trafficPlan(seed), 1, 1, 0);
      expect(slotOne).not.toBeNull();
      const v = slotOne as Vehicle;
      expect(v.kind).not.toBe('truck');
      expect(v.place - v.length / 2 - HALF_CAR).toBeGreaterThanOrEqual(50);
      expect(v.place - v.length / 2 - HALF_CAR + 10 * v.speed).toBeLessThan(360);
    }
  });

  it('lets no vehicle reach a full-speed car from behind in the first 600 ticks', () => {
    for (const seed of SEEDS) {
      const path = createRoadPath(seed);
      const plan = trafficPlan(seed);
      const behind = new Set(trafficBetween(plan, 0, -2000, 0).map((v) => v.id));
      let race = createRace(seed);
      for (let tick = 1; tick <= 600; tick++) {
        race = stepRace(race, { steer: 0, brake: false }, path);
        const rear = race.car.distance - HALF_CAR;
        for (const v of trafficBetween(plan, tick, rear - 200, rear + 50)) {
          if (behind.has(v.id)) expect(v.place + v.length / 2).toBeLessThan(rear);
        }
      }
    }
  });
});

describe('traffic is a function of the seed and the tick (SC-001)', () => {
  it('gives deep-equal traffic for one seed and different traffic for another', () => {
    expect(sample(1, 3600)).toEqual(sample(1, 3600));
    expect(sample(1, 3600)).not.toEqual(sample(2, 3600));
    expect(trafficPlan(1)).toEqual(trafficPlan(1));
  });

  it('agrees on the vehicles shared by two overlapping windows', () => {
    const plan = trafficPlan(3);
    const a = trafficBetween(plan, 900, 0, 1000);
    const b = trafficBetween(plan, 900, 500, 1500);
    const shared = (v: Vehicle) => v.place >= 500 && v.place <= 1000;
    expect(a.filter(shared).length).toBeGreaterThan(0);
    expect(b.filter(shared)).toEqual(a.filter(shared));
  });

  it('imports nothing outside the core and nothing from the car or the race', () => {
    const source = readFileSync('src/core/traffic.ts', 'utf8');
    const imports = [...source.matchAll(/from '([^']+)'/g)].map((m) => m[1]);
    expect(imports.length).toBeGreaterThan(0);
    for (const path of imports) {
      expect(path).toMatch(/^\.\/[a-z-]+$/);
      expect(path).not.toMatch(/car|race/);
    }
  });
});
