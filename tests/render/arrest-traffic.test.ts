/**
 * Spec 054: the arrest scene with no vehicle drawn through the player's car or the police car.
 * User Story 1 (a crash ahead or beside), User Story 2 (a vehicle that hits from behind), User
 * Story 3 scenario 1 (the officer's bust), SC-001's and SC-002's sweep.
 */
import { describe, expect, it } from 'vitest';
import { TRAP_ID } from '../../src/core/police';
import { trafficBetween } from '../../src/core/traffic';
import { bustCar, ownSide, startArrest, stepArrest } from '../../src/render/arrest';
import {
  CAR_BOX,
  OVER_DEPTH,
  PUSH_CLEAR,
  movedVehicles,
  overlapDepth,
  sceneTraffic,
} from '../../src/render/arrest-traffic';
import {
  SCRIPTS,
  arrestSweep,
  crashKind,
  endsBehind,
  playScene,
  toBust,
  type SweepRow,
} from './arrest-helpers';

describe('a crash into a vehicle ahead or beside stays clean (US1)', () => {
  for (const [seed, bust, kind] of [
    [143, 3820, 'ahead'],
    [142, 2520, 'side'],
    [102, 9211, 'ahead'],
    [55, 999, 'ahead'],
  ] as const) {
    it(`seed ${seed} with no key: busted at ${bust} (${kind}), no vehicle over 0.25 m, the police car 6 to 8 m behind`, () => {
      const found = toBust(seed, SCRIPTS.none!)!;
      expect([found.race.tick, crashKind(found.race, found.before)]).toEqual([bust, kind]);
      const { scene, broken, measure } = playScene(found.race, found.pursuer);
      expect(broken).toBeNull();
      expect(measure.over).toBe(0);
      expect(measure.deepest).toBeLessThanOrEqual(OVER_DEPTH);
      expect(endsBehind(scene)).toBe(true);
    });
  }

  it('seed 143: the truck ahead is pushed on at the car’s speed while they touch, then goes on at its own and keeps its metres', () => {
    const found = toBust(143, SCRIPTS.none!)!;
    const truck = found.race.crash.last!.vehicleId;
    const traffic = sceneTraffic(found.race, found.pursuer?.id ?? null)!;
    const scene = startArrest(found.race.tick, bustCar(found.race), found.pursuer, traffic);
    const i = traffic.ids.indexOf(truck);
    let touched = 0;
    let free = 0;
    let lastD = 0;
    while (!scene.over) {
      stepArrest(scene);
      const t = scene.traffic!;
      if (t.kind[i] === 0) continue;
      const own = traffic.speed[i * 301 + scene.k]!;
      const gap = t.boxPlace[i]! - scene.car.place - (traffic.lengths[i]! + CAR_BOX.length) / 2;
      if (Math.abs(gap - PUSH_CLEAR) < 1e-9) {
        // Pushed on this tick, touching: at the car's speed.
        touched += 1;
        expect(t.v[i]).toBeGreaterThanOrEqual(scene.car.speed - 1e-9);
      } else if (t.v[i] === own) {
        // Back at its own speed: the metres it was pushed stay.
        free += 1;
        expect(t.d[i]).toBeCloseTo(lastD, 9);
      }
      lastD = t.d[i]!;
    }
    expect(touched).toBeGreaterThan(0);
    expect(free).toBeGreaterThan(0);
    expect(lastD).toBeGreaterThan(1);
    expect(movedVehicles(scene.traffic!).find((m) => m.id === truck)?.kind).toBe('pushed');
  });

  it('seed 142: the car crosses to the shoulder only where its way is free', () => {
    const found = toBust(142, SCRIPTS.none!)!;
    const traffic = sceneTraffic(found.race, found.pursuer?.id ?? null)!;
    const scene = startArrest(found.race.tick, bustCar(found.race), found.pursuer, traffic);
    while (!scene.over) {
      const before = scene.car.offset;
      stepArrest(scene);
      if (scene.car.offset === before) continue;
      const t = scene.traffic!;
      for (let i = 0; i < traffic.count; i++) {
        if (Number.isNaN(t.boxPlace[i]!)) continue;
        const depth = overlapDepth(
          scene.car.place,
          scene.car.offset,
          CAR_BOX.length,
          CAR_BOX.width,
          t.boxPlace[i]!,
          t.boxOffset[i]!,
          traffic.lengths[i]!,
          traffic.widths[i]!,
        );
        expect(depth).toBeLessThanOrEqual(OVER_DEPTH);
      }
    }
    expect(endsBehind(scene)).toBe(true);
  });

  it('seed 64, brake and left for 40 ticks after the hit: the car beside keeps to its own side', () => {
    const found = toBust(64, SCRIPTS.brakeLeft!)!;
    expect(found.race.tick).toBe(5093);
    const traffic = sceneTraffic(found.race, found.pursuer?.id ?? null)!;
    const scene = startArrest(found.race.tick, bustCar(found.race), found.pursuer, traffic);
    // Every vehicle beside the car at the bust, clear of it across, stays on its own side of it.
    const beside: { i: number; sign: number }[] = [];
    const t0 = scene.traffic!;
    for (let i = 0; i < traffic.count; i++) {
      const p = t0.boxPlace[i]!;
      if (Number.isNaN(p)) continue;
      const along = Math.abs(p - scene.car.place) < (traffic.lengths[i]! + CAR_BOX.length) / 2;
      const across = t0.boxOffset[i]! - scene.car.offset;
      if (along && Math.abs(across) >= (traffic.widths[i]! + CAR_BOX.width) / 2 - 0.02)
        beside.push({ i, sign: Math.sign(across) });
    }
    expect(beside.length).toBeGreaterThan(0);
    while (!scene.over) {
      stepArrest(scene);
      for (const { i, sign } of beside) {
        const p = scene.traffic!.boxPlace[i]!;
        if (Number.isNaN(p)) continue;
        const along = Math.abs(p - scene.car.place) < (traffic.lengths[i]! + CAR_BOX.length) / 2;
        if (along) expect(Math.sign(scene.traffic!.boxOffset[i]! - scene.car.offset)).toBe(sign);
      }
    }
    expect(endsBehind(scene)).toBe(true);
  });
});

describe('a vehicle that hits from behind brakes and goes round (US2)', () => {
  it('seed 102, the brakeRight script: busted at 9289; the hitter goes round away from the shoulder within the limits, its brake lamps on only while braking', () => {
    const found = toBust(102, SCRIPTS.brakeRight!)!;
    expect([found.race.tick, crashKind(found.race, found.before)]).toEqual([9289, 'behind']);
    const hitter = found.race.crash.last!.vehicleId;
    const traffic = sceneTraffic(found.race, found.pursuer?.id ?? null)!;
    const scene = startArrest(found.race.tick, bustCar(found.race), found.pursuer, traffic);
    const i = traffic.ids.indexOf(hitter);
    let braked = 0;
    while (!scene.over) {
      const t = scene.traffic!;
      const was = t.kind[i] === 0 ? traffic.speed[i * 301 + scene.k]! : t.v[i]!;
      stepArrest(scene);
      if (t.kind[i] === 0) continue;
      // Its lamps say exactly whether its drawn speed fell.
      expect(t.braking[i] === 1).toBe(t.v[i]! < was - 1e-9);
      if (t.braking[i] === 1) braked += 1;
      // Never toward the chosen shoulder.
      expect(t.a[i]! * scene.side).toBeLessThanOrEqual(1e-9);
    }
    expect(braked).toBeGreaterThan(0);
    const { broken, measure } = playScene(found.race, found.pursuer);
    expect(broken).toBeNull();
    expect(measure.over).toBeLessThanOrEqual(15);
  });
});

describe('the officer’s bust (US3 scenario 1)', () => {
  it('day 2 seed 5 with no key: busted by the officer at 12 999, nothing over 0.25 m after frame 0', () => {
    const found = toBust(5, SCRIPTS.none!, 2)!;
    expect([found.race.tick, crashKind(found.race, found.before)]).toEqual([12_999, 'officer']);
    const { scene, broken, measure } = playScene(found.race, found.pursuer);
    expect(broken).toBeNull();
    expect(measure.overAfterFirst).toBe(0);
    expect(endsBehind(scene)).toBe(true);
    expect(scene.pursuer?.id).toBe(TRAP_ID + 2);
  });

  it('day 2 seed 59 with no key (an officer bust in a pursuit): the parked trap car is pushed on, then stops within 0.5 m/s a tick and stays', () => {
    const found = toBust(59, SCRIPTS.none!, 2)!;
    expect([found.race.tick, crashKind(found.race, found.before)]).toEqual([14_390, 'officer']);
    const traffic = sceneTraffic(found.race, found.pursuer?.id ?? null)!;
    const trap = traffic.kinds.indexOf('trap');
    expect(trap).toBeGreaterThanOrEqual(0);
    const scene = startArrest(found.race.tick, bustCar(found.race), found.pursuer, traffic);
    let pushed = false;
    let stood = 0;
    while (!scene.over) {
      const t = scene.traffic!;
      const was = t.v[trap]!;
      const from = t.boxPlace[trap]!;
      stepArrest(scene);
      if (t.kind[trap] === 0) continue;
      // It never moves across, and only the push raises its speed.
      expect(t.a[trap]).toBe(0);
      if (t.v[trap]! > was) pushed = true;
      else expect(was - t.v[trap]!).toBeLessThanOrEqual(0.5 + 1e-9);
      // At rest and not pushed again, it stays where it stopped.
      if (was === 0 && t.v[trap] === 0) {
        stood += 1;
        expect(t.boxPlace[trap]).toBe(from);
      }
    }
    expect(pushed).toBe(true);
    expect(stood).toBeGreaterThan(0);
    expect(scene.traffic!.v[trap]).toBe(0);
    const { broken, measure } = playScene(found.race, found.pursuer);
    expect(broken).toBeNull();
    expect(measure.overAfterFirst).toBe(0);
  });
});

describe('the rules stay untouched (SC-003)', () => {
  it('the rules’ traffic between two places is the same after a scene', () => {
    const found = toBust(143, SCRIPTS.none!)!;
    const plan = found.race.traffic!;
    const at = (k: number) =>
      JSON.stringify(
        trafficBetween(
          plan,
          found.race.tick + k,
          found.race.car.distance - 100,
          found.race.car.distance + 300,
        ),
      );
    const before = [0, 60, 180].map(at);
    playScene(found.race, found.pursuer);
    expect([0, 60, 180].map(at)).toEqual(before);
  });

  it('a car with no traffic around keeps its own shoulder and no wait', () => {
    const scene = startArrest(100, { distance: 50, offset: 1, speed: 20 }, null);
    expect([scene.side, scene.wait, scene.today]).toEqual([ownSide(scene.from), 0, true]);
  });
});

describe('the sweep (SC-001, SC-002)', () => {
  const rows = arrestSweep();
  const of = (kind: SweepRow['kind']) => rows.filter((r) => r.kind === kind);

  it('has the spec’s 252 day-1 arrests (ahead 92, side 48, behind 112) and 47 day-2 officer busts', () => {
    const day1 = rows.filter((r) => r.day === 1);
    expect(day1.length).toBe(252);
    expect([of('ahead').length, of('side').length, of('behind').length]).toEqual([92, 48, 112]);
    expect(of('officer').length).toBe(47);
    // The rows by kind, for the PR's SC-005 table.
    const lines = ['ahead', 'side', 'behind', 'officer'].map((kind) => {
      const list = of(kind as SweepRow['kind']);
      const n = (f: (r: SweepRow) => boolean) => list.filter(f).length;
      const waits = list.map((r) => r.wait).sort((a, b) => a - b);
      return [
        kind,
        `arrests ${list.length}`,
        `over 0.25 m ${n((r) => r.measure.over > 0)} (after frame 0 ${n((r) => r.measure.overAfterFirst > 0)})`,
        `over 1 m ${n((r) => r.measure.deepest > 1)}`,
        `more than 15 ticks ${n((r) => r.measure.over > 15)}`,
        `more than 36 ticks ${n((r) => r.measure.over > 36)}`,
        `most ticks ${Math.max(...list.map((r) => r.measure.over))}`,
        `other shoulder ${n((r) => r.otherShoulder)}`,
        `median wait ${waits[waits.length >> 1]} (most ${waits.at(-1)})`,
        `longest scene ${Math.max(...list.map((r) => r.length))}`,
      ].join(' | ');
    });
    console.log(lines.join('\n'));
  });

  it('after a crash ahead or beside no vehicle overlaps either car by more than 0.25 m', () => {
    const over = [...of('ahead'), ...of('side')].filter((r) => r.measure.over > 0);
    expect(over.map((r) => `${r.script} seed ${r.seed}`)).toEqual([]);
  });

  it('after a hit from behind at most 5 of 112 show more than 0.25 m on more than 15 ticks and none on more than 36', () => {
    const behind = of('behind');
    expect(behind.filter((r) => r.measure.over > 15).length).toBeLessThanOrEqual(5);
    expect(behind.filter((r) => r.measure.over > 36)).toEqual([]);
  });

  it('after the officer’s bust nothing is over 0.25 m after frame 0', () => {
    expect(of('officer').filter((r) => r.measure.overAfterFirst > 0)).toEqual([]);
  });

  it('every scene ends behind, both cars and every moved vehicle within their per-tick limits, no moved vehicle into another', () => {
    const bad = rows.filter((r) => !r.ends || r.broken !== null || r.measure.intoVehicle > 0);
    expect(bad.map((r) => `${r.script} day ${r.day} seed ${r.seed}: ${r.broken ?? 'end'}`)).toEqual(
      [],
    );
    expect(Math.max(...rows.map((r) => r.length))).toBeLessThanOrEqual(300);
  });
});
