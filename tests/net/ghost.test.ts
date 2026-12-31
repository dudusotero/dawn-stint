import { describe, expect, it } from 'vitest';
import { createRace, stepRace, type RaceState } from '../../src/core/race';
import { createRoadPath } from '../../src/core/road-path';
import { DAY_TICKS } from '../../src/core/day-clock';
import { ROAD_LAYOUT, startCarPlace } from '../../src/core/road';
import {
  AWAY_STEPS_PER_FRAME,
  BLEND_MS,
  NO_CORRECTION,
  awayRace,
  clearShare,
  endFade,
  corrected,
  gapOf,
  ghostPlace,
  ghostsToShow,
  inDrawnStretch,
  isStale,
  newCorrection,
  stepAwayCar,
} from '../../src/net/ghost';
import { keep, type Kept } from '../../src/net/standings';
import { layoutMarkers, markerText } from '../../src/net/markers';
import type { CarId } from '../../src/assets/cars';
import { playerColor } from '../../src/assets/palette';
import { AWAY_LIMIT, MAX_AWAY_TICK, byteLength, type RoomPlayer } from '../../src/net/protocol';

const status = {
  tick: 600,
  distance: 1000,
  offset: 2,
  speed: 30,
  heading: 0.1,
  left: 10,
  crash: false,
  overtakes: 0,
  idle: 0,
  driven: true,
  markDay: 1,
  markDistance: 1000,
};

describe('the ghost (spec 013 FR-004, SC-001)', () => {
  it('is moved on at its speed to the viewer’s tick, for 0.5 s at most', () => {
    expect(ghostPlace(status, 606).distance).toBeCloseTo(1003);
    expect(ghostPlace(status, 594).distance).toBeCloseTo(997);
    expect(ghostPlace(status, 700).distance).toBeCloseTo(1015);
    expect(ghostPlace(status, 600).offset).toBe(2);
  });

  it('blends a new status in over 200 ms instead of jumping', () => {
    const drawn = { distance: 1002, offset: 2, heading: 0 };
    const next = ghostPlace(status, 600);
    const c = newCorrection(drawn, next, 10_000);
    expect(corrected(next, c, 10_000).distance).toBeCloseTo(1002);
    expect(corrected(next, c, 10_000 + BLEND_MS / 2).distance).toBeCloseTo(1001);
    expect(corrected(next, c, 10_000 + BLEND_MS).distance).toBe(1000);
    expect(corrected(next, NO_CORRECTION, 5).distance).toBe(1000);
  });

  it('is dimmed after 0.5 s without a status; drawn from 26 m behind to 116 m ahead', () => {
    expect(isStale(1000, 1500)).toBe(false);
    expect(isStale(1000, 1501)).toBe(true);
    expect(inDrawnStretch(gapOf(1116, 1000))).toBe(true);
    expect(inDrawnStretch(gapOf(1117, 1000))).toBe(false);
    expect(inDrawnStretch(-26)).toBe(true);
    expect(inDrawnStretch(-27)).toBe(false);
  });
});

describe('the ghosts to show (spec 022 FR-007, SC-001)', () => {
  const player = (n: number, car: CarId, racing = true): RoomPlayer => ({
    n,
    nick: `P${n}`,
    name: `P${n}`,
    car,
    racing,
    connected: true,
    away: false,
    raced: true,
  });
  const players = [
    player(1, 'earlyRiser'),
    player(2, 'heavyweight'),
    player(3, 'violetHour'),
    player(4, 'violetHour', false),
  ];
  const at = (distance: number) => ({ place: { distance, offset: 0, heading: 0 } });
  const cars = new Map([
    [1, at(1000)],
    [2, at(1010)],
    [3, at(1500)],
    [4, at(1000)],
  ]);
  const ghosts = [3, 4, 2, 1].map((number) => ({ number, kept: null }));
  const shown = (you: number, viewer: number, max = 7) =>
    ghostsToShow(ghosts, players, cars, you, viewer, max).map((ghost) => [
      ghost.player.n,
      ghost.player.car,
      ghost.color,
      ghost.drawn,
    ]);

  it('gives everyone else who races in their own car and colour, drawn when near (US3-1)', () => {
    expect(shown(1, 1000)).toEqual([
      [2, 'heavyweight', playerColor(2), true],
      [3, 'violetHour', playerColor(3), false],
    ]);
    expect(shown(4, 1005, 1).map(([, , , drawn]) => drawn)).toEqual([true, false, false]);
  });

  it('gives a player who watches the followed player’s car too (US3-2)', () => {
    expect(shown(4, 1500)).toEqual([
      [1, 'earlyRiser', playerColor(1), false],
      [2, 'heavyweight', playerColor(2), false],
      [3, 'violetHour', playerColor(3), true],
    ]);
  });
});

describe('a ghost in the viewer’s own car', () => {
  const { length, width } = startCarPlace(ROAD_LAYOUT);

  it('is not drawn over the car while both are in the same place', () => {
    expect(clearShare(0, 0)).toBe(0);
    expect(clearShare(0.4, 0)).toBe(0);
    expect(clearShare(0, -0.4)).toBe(0);
  });

  it('is whole once the two cars no longer overlap, ahead, behind and at either side', () => {
    for (const [gap, side] of [
      [length, 0],
      [-length, 0],
      [0, width],
      [0, -width],
      [60, 0],
    ] as const)
      expect(clearShare(gap, side)).toBe(1);
  });

  it('comes out little by little, never back and forth', () => {
    let last = 0;
    for (let side = 0; side <= width; side += 0.05) {
      const share = clearShare(0, side);
      expect(share).toBeGreaterThanOrEqual(last);
      expect(share - last).toBeLessThan(0.07);
      last = share;
    }
    expect(last).toBeGreaterThan(0.9);
  });
});

describe('markers (spec 013 FR-005, SC-001)', () => {
  it('give the nickname and the signed distance in 10 m steps', () => {
    expect(markerText('Ana', 123)).toBe('Ana +120 m');
    expect(markerText('Ana', 125)).toBe('Ana +130 m');
    expect(markerText('Ana', -38)).toBe('Ana \u221240 m');
  });

  it('stay below the horizon, clear of each other and of the rects to avoid', () => {
    for (const [width, height] of [
      [1280, 720],
      [390, 844],
      [844, 390],
    ] as const) {
      const avoid = [
        { x: 0, y: height - 120, width: 200, height: 120 },
        { x: width - 120, y: height - 120, width: 120, height: 120 },
      ];
      const horizonY = height * 0.2;
      const boxes = layoutMarkers(
        (['ahead', 'ahead', 'behind', 'ahead', 'behind', 'behind', 'ahead'] as const).map(
          (side) => ({ side, tall: false }),
        ),
        { width, height, horizonY, margin: 12, avoid },
      );
      const placed = boxes.filter((b) => b !== null);
      expect(placed.length).toBe(7);
      for (const [i, a] of placed.entries()) {
        expect(a.y).toBeGreaterThan(horizonY);
        expect(a.x).toBeGreaterThanOrEqual(0);
        expect(a.x + a.width).toBeLessThanOrEqual(width);
        for (const b of [...placed.slice(i + 1), ...avoid]) {
          const apart =
            a.x + a.width <= b.x ||
            b.x + b.width <= a.x ||
            a.y + a.height <= b.y ||
            b.y + b.height <= a.y;
          expect(apart).toBe(true);
        }
      }
    }
  });
});

const sent = (state: RaceState): RaceState => JSON.parse(JSON.stringify(state)) as RaceState;

describe('away states (spec 013 FR-007)', () => {
  it('take the traffic, the weather and the target from the room’s race, not the message', () => {
    const honest = createRace(7, { idle: true });
    const params = { seed: 7, target: null, day: null };
    const crafted = {
      ...sent(honest),
      traffic: { seed: 7, laneSpeeds: [1e300, 0, -1e300], lanePhases: [1e18, 0, 0] },
      weather: { seed: 7, extra: 1 },
      day: {
        number: 900,
        target: 1000,
        left: 1000,
        met: false,
        firstTarget: 1000,
        surplus: 0,
        carried: 0,
      },
    };
    const car = awayRace(crafted, params);
    expect(car).toEqual(honest);
    expect(car && stepAwayCar(keep(null, car), 600, createRoadPath(7))?.latest.tick).toBe(600);
    expect(awayRace(sent(honest), { ...params, seed: 8 })).toBeNull();
  });

  it('keep the close passes: marks, open stretches and the last pass (spec 039 FR-008)', () => {
    const path = createRoadPath(21);
    let state = createRace(21, { closeMarks: 3, idle: true });
    // Seed 21 passes close at 859 (spec 049 moved it from 461, 462 before spec 048): at 858 its
    // stretch is open.
    while (state.tick < 858) state = stepRace(state, { steer: 0, brake: false }, path);
    expect(state.close?.open.length).toBeGreaterThan(0);
    const car = awayRace(sent(state), { seed: 21, target: null, day: null });
    expect(car?.close).toEqual(state.close);
    const back = car && stepAwayCar(keep(null, car), 859, path)?.latest;
    expect(back?.close?.marks).toBe(4);
    expect(back?.close?.last?.tick).toBe(859);
  });

  it('keep the chain of close passes, which goes on after the rebuild (spec 052 US3-1)', () => {
    const path = createRoadPath(2);
    let state = createRace(2, { idle: true });
    // Seed 2 with no key passes close at 1534 and 1615; at 1600 its chain is 1, made 3 here.
    while (state.tick < 1600) state = stepRace(state, { steer: 0, brake: false }, path);
    const close = state.close!;
    expect(close.chain).toEqual({ length: 1, last: 1534 });
    state = {
      ...state,
      close: { ...close, passes: close.passes + 2, chain: { length: 3, last: 1534 } },
    };
    const car = awayRace(sent(state), { seed: 2, target: null, day: null });
    expect(car?.close).toEqual(state.close);
    const back = car && stepAwayCar(keep(null, car), 1615, path)?.latest;
    expect(back?.close?.chain).toEqual({ length: 4, last: 1615 });
  });

  it('step with bounded work at every bound at once', () => {
    const path = createRoadPath(7);
    const tick = MAX_AWAY_TICK - 600;
    const huge = 0x7fffffff;
    const crafted = {
      ...sent(createRace(7, { idle: true })),
      tick,
      car: {
        distance: (tick * 40) / 60 + 100,
        offset: -20,
        speed: 60,
        heading: -1.5,
        surface: 'road',
        slideTo: 1.5,
      },
      lastCommand: { steer: 1000, brake: true },
      crash: { controlUntil: MAX_AWAY_TICK, protectedUntil: -1, last: null },
      overtakes: {
        count: huge,
        passes: huge,
        passedBy: huge,
        sides: Array.from({ length: 256 }, (_, i) => [huge - i, 'ahead']),
      },
    };
    const car = awayRace(crafted, { seed: 7, target: 1, day: 20 });
    expect(car).not.toBeNull();
    const stepped = car && stepAwayCar(keep(null, car), huge, path)?.latest;
    expect(stepped?.tick).toBe(MAX_AWAY_TICK);
    expect(stepped?.overtakes.sides.length).toBeLessThan(40);
    // At most 720 km of road, its segments 70 m long or so.
    expect(path.segments.length).toBeLessThan(15_000);
  });

  it('accept every state of an honest race as it is: crashes, slides, the snow, late days and pursuits', () => {
    let pursuits = 0;
    for (const params of [
      // Seeds 7 and 3 of day 1 are busted early by the police (spec 026); seeds 4 and 13 drive
      // their days, and seed 4 on day 20 and seed 7 on day 2 have pursuits under way.
      { seed: 4, target: null, day: null },
      { seed: 13, target: 1, day: null },
      { seed: 11, target: null, day: 20 },
      { seed: 4, target: null, day: 20 },
      { seed: 5, target: 1, day: 2 },
      { seed: 7, target: 1, day: 2 },
    ]) {
      const path = createRoadPath(params.seed);
      let state = createRace(params.seed, {
        path,
        idle: true,
        ...(params.target !== null && { target: params.target }),
        ...(params.day !== null && { startDay: params.day }),
      });
      const seen = { crash: 0, slide: 0, barrier: 0 };
      for (let i = 0; i < 24_000 && state.result === null; i++) {
        // Weaves from side to side with releases, so it crashes, slides and meets the barrier.
        const phase = Math.floor(i / 45) % 4;
        const command = { steer: phase === 0 ? 15 : phase === 2 ? -15 : 0, brake: i % 900 < 30 };
        if (i % 7 === 0) {
          const message = sent(state);
          expect(byteLength(JSON.stringify(message))).toBeLessThan(AWAY_LIMIT - 100);
          const car = awayRace(message, params);
          if (JSON.stringify(car) !== JSON.stringify(state)) expect(car).toEqual(state);
        }
        if (state.crash.controlUntil >= state.tick) seen.crash += 1;
        if (state.car.slideTo !== null) seen.slide += 1;
        if (state.car.surface === 'barrier') seen.barrier += 1;
        if (state.police.pursuit !== null) pursuits += 1;
        state = stepRace(state, command, path);
      }
      expect(seen.crash).toBeGreaterThan(0);
      expect(seen.slide).toBeGreaterThan(0);
    }
    expect(pursuits).toBeGreaterThan(0);
  });

  it('accept a car at top speed all the way to the 100th day', () => {
    for (const day of [1, 20, 50, 99]) {
      const tick = day * 10_800 + 5;
      const base = createRace(7, { idle: true });
      const state = {
        ...base,
        tick,
        car: { ...base.car, distance: (tick * 40) / 60, speed: 40 },
        day: {
          number: day + 1,
          target: 150,
          left: 3,
          met: false,
          firstTarget: 60,
          surplus: 0,
          carried: 0,
        },
      };
      const car = awayRace(sent(state), { seed: 7, target: null, day: null });
      expect(car).toMatchObject({ tick, day: { number: day + 1, left: 3 } });
    }
  });
});

describe('the idle count of an away car (spec 047 FR-004, SC-002)', () => {
  // Seed 26, never busted with no key on day 1 (seed 3 is busted at 2 072 since spec 048).
  const params = { seed: 26, target: null, day: null };
  const HELD = { steer: 0, brake: false, held: true };
  const NONE = { steer: 0, brake: false };

  it('refuses a state without the idle count (a race alone’s) and keeps it otherwise', () => {
    expect(awayRace(sent(createRace(26)), params)).toBeNull();
    const online = createRace(26, { idle: true });
    expect(awayRace(sent(online), params)?.idle).toEqual(online.idle);
  });

  it('a hidden car carried on by another page stops its mark and goes out on the same tick (US2-8)', () => {
    const path = createRoadPath(26);
    let own = createRace(26, { idle: true, path });
    // Driven to tick 300, then hidden 10 s later (tick 900) with no command since.
    while (own.tick < 900) own = stepRace(own, own.tick < 300 ? HELD : NONE, path);
    const proxyPath = createRoadPath(26);
    let proxy: Kept | null = keep(null, awayRace(sent(own), params)!);
    while (own.result === null) own = stepRace(own, NONE, path);
    for (let tick = 900; proxy && proxy.latest.result === null; tick += 600) {
      proxy = stepAwayCar(proxy, tick, proxyPath);
    }
    expect(own.result).toMatchObject({ reason: 'stopped', endTick: 300 + 1800 });
    expect(proxy!.latest.result).toEqual(own.result);
    expect(proxy!.latest.idle).toEqual(own.idle);
    expect(own.idle!.mark.distance).toBeLessThan(own.car.distance);
  });

  it('a car hidden 10 s after its last command and back 15 s later races on, its mark caught up (US2-7)', () => {
    const path = createRoadPath(26);
    let own = createRace(26, { idle: true, path });
    while (own.tick < 900) own = stepRace(own, own.tick < 300 ? HELD : NONE, path);
    let proxy: Kept | null = keep(null, awayRace(sent(own), params)!);
    const proxyPath = createRoadPath(26);
    proxy = stepAwayCar(stepAwayCar(proxy, 1800, proxyPath)!, 1800, proxyPath);
    const back = awayRace(sent(proxy!.latest), params)!;
    expect(back.result).toBeNull();
    expect(back.idle?.count).toBe(1500);
    const driven = stepRace(back, HELD, path);
    expect(driven.result).toBeNull();
    expect(driven.idle?.mark.distance).toBe(driven.car.distance);
  });
});

describe('away cars', () => {
  it('steps an away car at most AWAY_STEPS_PER_FRAME ticks a frame', () => {
    const path = createRoadPath(7);
    const car = keep(null, createRace(7, { idle: true }));
    const once = stepAwayCar(car, 1_000_000, path);
    expect(once?.latest.tick).toBe(AWAY_STEPS_PER_FRAME);
    const twice = once && stepAwayCar(once, AWAY_STEPS_PER_FRAME + 10, path);
    expect(twice?.latest.tick).toBe(AWAY_STEPS_PER_FRAME + 10);
  });

  it('keeps every sunrise a car passes while it catches up (spec 014 R4)', () => {
    const path = createRoadPath(7);
    const base = createRace(7, { idle: true });
    const met = { ...base.day!, left: 0, met: true };
    const tick = 2 * DAY_TICKS - 5;
    let kept = keep(null, { ...base, tick, day: { ...met, number: 2 } });
    kept = stepAwayCar(kept, tick + 10, path)!;
    kept = keep(kept, { ...kept.latest, tick: 3 * DAY_TICKS - 5, day: { ...met, number: 3 } });
    kept = stepAwayCar(kept, 3 * DAY_TICKS + 10, path)!;
    expect(kept.sunrises.map((s) => s.tick)).toEqual([2 * DAY_TICKS, 3 * DAY_TICKS]);
    expect(kept.latest.tick).toBe(3 * DAY_TICKS + 10);
  });

  it('drops an away car the rules throw on', () => {
    const path = createRoadPath(7);
    const broken = { ...createRace(7, { idle: true }), crash: undefined } as unknown as RaceState;
    expect(stepAwayCar(keep(null, broken), 10, path)).toBeNull();
  });
});

describe('the surplus in an away state (spec 041 FR-007, SC-006)', () => {
  const params = { seed: 21, target: 1, day: null };
  const path = createRoadPath(21);
  // Seed 21 with ?target=1 meets its target at 859 with no key (spec 049 moved it from 462); the
  // surplus is given 9 here.
  let met = createRace(21, { target: 1, idle: true });
  while (met.tick < 870) met = stepRace(met, { steer: 0, brake: false }, path);
  const state: RaceState = {
    ...met,
    day: met.day && { ...met.day, surplus: 9, carried: 0 },
  };

  it('comes back with the same surplus and amount carried through JSON', () => {
    expect(state.day?.met).toBe(true);
    const car = awayRace(sent(state), params);
    expect(car?.day).toEqual(state.day);
  });

  it("carries nothing into a race's first day, whatever the message says", () => {
    const day = { ...(state.day as NonNullable<RaceState['day']>), carried: 3 };
    const car = awayRace({ ...sent(state), day }, params);
    expect(car?.day?.number).toBe(1);
    expect(car?.day?.carried).toBe(0);
    expect(car?.day?.surplus).toBe(9);
  });

  it('refuses a state without the new day fields, or out of bounds, or a surplus on a day not met', () => {
    const day = { ...(state.day as NonNullable<RaceState['day']>) };
    const without = { ...day } as Record<string, unknown>;
    delete without.surplus;
    delete without.carried;
    expect(awayRace({ ...sent(state), day: without }, params)).toBeNull();
    expect(awayRace({ ...sent(state), day: { ...day, surplus: -1 } }, params)).toBeNull();
    expect(awayRace({ ...sent(state), day: { ...day, carried: 1e9 } }, params)).toBeNull();
    expect(awayRace({ ...sent(state), day: { ...day, left: 3, met: false } }, params)).toBeNull();
    expect(awayRace({ ...sent(state), day: { ...day, extra: 1 } }, params)).toBeNull();
  });
});

describe('endFade (spec 043 FR-004)', () => {
  it('is whole until 30 ticks before the end, falls evenly and is 0 at the end', () => {
    expect(endFade(0, 600)).toBe(1);
    expect(endFade(570, 600)).toBe(1);
    expect(endFade(585, 600)).toBeCloseTo(0.5);
    expect(endFade(600, 600)).toBe(0);
    expect(endFade(700, 600)).toBe(0);
  });

  it('never rises as the tick goes on', () => {
    let last = 1;
    for (let tick = 0; tick <= 620; tick += 0.5) {
      const fade = endFade(tick, 600);
      expect(fade).toBeLessThanOrEqual(last);
      last = fade;
    }
  });
});
