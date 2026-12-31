/**
 * Spec 049 SC-003, US1 scenarios 4 to 8 and US2 scenarios 3 and 4 (research R11): the first races'
 * tips, stepped beside races driven by scripted commands on pinned seeds. Steering first, the brake
 * when a slower vehicle ahead closes in, the nitro after five overtakes, online the quick messages;
 * one at a time, each until it is done, then a 30-tick check.
 */
import { describe, expect, it } from 'vitest';
import { STEER_MAX, turnRate } from '../../src/core/car';
import { hasControl } from '../../src/core/crash';
import { createRace, stepRace, type InputCommand, type RaceState } from '../../src/core/race';
import { ROAD_LAYOUT } from '../../src/core/road';
import { createRoadPath, curvatureAt, headingAt, type RoadPath } from '../../src/core/road-path';
import { trafficBetween, vehicleOffset } from '../../src/core/traffic';
import { TEXT } from '../../src/ui/text';
import {
  CHECK_TICKS,
  QUICK_TIP_TICKS,
  closing,
  createTips,
  laneOf,
  stepTips,
  tipContent,
  tipOnScreen,
  type TipId,
  type TipInputs,
  type TipsState,
} from '../../src/ui/tips';

/** Steers toward `aim` across the road, following its curves (the title's driver with an aim). */
function toward(race: RaceState, path: RoadPath, aim: number, brake = false): InputCommand {
  const car = race.car;
  const turn = turnRate(car.speed);
  if (turn === 0) return { steer: 0, brake };
  const angle = car.heading - headingAt(path, car.distance);
  const target = Math.min(0.07, Math.max(-0.07, -0.05 * (car.offset - aim)));
  const rate = car.speed * curvatureAt(path, car.distance) + 3 * (target - angle);
  const steer = Math.round((-rate / turn) * STEER_MAX);
  return { steer: Math.min(STEER_MAX, Math.max(-STEER_MAX, steer)), brake };
}

const laneCentre = (lane: number): number =>
  ((ROAD_LAYOUT.laneCount - 1) / 2 - lane) * ROAD_LAYOUT.laneWidth;

/** The lane whose nearest vehicle ahead is farthest (the one kept unless another is 20 m better). */
function freeLane(race: RaceState, keep: number): number {
  const { distance } = race.car;
  const vehicles = trafficBetween(race.traffic!, race.tick, distance, distance + 150);
  let best = keep;
  let far = -1;
  for (let lane = 0; lane < ROAD_LAYOUT.laneCount; lane++) {
    const gaps = vehicles
      .filter((v) => laneOf(vehicleOffset(v)) === lane && v.place > distance + 3)
      .map((v) => v.place - distance);
    const gap = gaps.length > 0 ? Math.min(...gaps) : 999;
    if (gap > far + (lane === keep ? -1 : 20)) {
      far = gap;
      best = lane;
    }
  }
  return best;
}

interface Frame {
  readonly race: RaceState;
  readonly tips: TipsState;
  readonly command: InputCommand;
}

interface Script {
  /** Leaves the start lane from tick 61. */
  readonly steer?: boolean;
  /** Presses the brake 20 ticks after the brake tip shows. */
  readonly brake?: boolean;
  /** Picks a free lane every 30 ticks from tick 200. */
  readonly weave?: boolean;
  /** Presses the nitro 30 ticks after its tip shows. */
  readonly nitro?: boolean;
  /** A nitro press on these ticks. */
  readonly nitroAt?: readonly number[];
  readonly inputs?: Partial<TipInputs>;
  readonly done?: readonly TipId[];
  /** Stops after this frame. */
  readonly until?: (frame: Frame) => boolean;
}

const NO_INPUTS: TipInputs = { due: true, online: false, watching: false, quickSent: false };

/** A race of `ticks` driven by `script`, with its tips stepped on every tick. */
function drive(seed: number, ticks: number, script: Script = {}): Frame[] {
  const path = createRoadPath(seed);
  let race = createRace(seed, { path });
  let tips = createTips(script.done ?? [], race);
  const start = laneOf(race.car.offset);
  let aim = start === 0 ? 1 : start - 1;
  const inputs = { ...NO_INPUTS, ...script.inputs };
  const frames: Frame[] = [{ race, tips, command: { steer: 0, brake: false } }];
  for (let i = 1; i <= ticks && race.result === null; i++) {
    const shown = tips.shown;
    const open = (id: TipId, after: number) =>
      shown?.id === id && shown.checkFrom === null && i > shown.since + after;
    if (script.weave && i > 200 && i % 30 === 0) aim = freeLane(race, aim);
    const lane = script.steer && i > 60 ? aim : start;
    let command = toward(race, path, laneCentre(lane), script.brake === true && open('brake', 20));
    if ((script.nitro && open('nitro', 30)) || script.nitroAt?.includes(i)) {
      command = { ...command, nitro: true };
    }
    const next = stepRace(race, command, path);
    tips = stepTips(tips, race, next, command, inputs);
    race = next;
    const frame = { race, tips, command };
    frames.push(frame);
    if (script.until?.(frame)) break;
  }
  return frames;
}

/** The tip on screen at each change: `tick:id` with ✓ for its check, `-` for none. */
function timeline(frames: readonly Frame[]): string[] {
  const out: string[] = [];
  let last = '';
  for (const { race, tips } of frames) {
    const s = tips.shown;
    const key = s === null ? '-' : `${s.id}${s.checkFrom !== null ? '✓' : ''}`;
    if (key !== last) out.push(`${race.tick}:${key}`);
    last = key;
  }
  return out;
}

const FULL: Script = { steer: true, brake: true, weave: true, nitro: true };

describe('the first race tips in order (spec 049 FR-003, SC-003)', () => {
  it('steering from tick 1 until another lane, the brake when a slower vehicle closes in, the nitro after five overtakes, each with a 30-tick check (seed 1)', () => {
    const frames = drive(1, 1000, FULL);
    expect(timeline(frames)).toEqual([
      '0:-',
      '1:steer',
      '134:steer✓',
      '164:-',
      '416:brake',
      '437:brake✓',
      '467:-',
      '705:nitro',
      '736:nitro✓',
      '766:-',
    ]);
    const at = (tick: number) => frames[tick]!;
    // Steering: done on the first tick the car is nearest another lane's centre.
    expect(laneOf(at(133).race.car.offset)).toBe(1);
    expect(laneOf(at(134).race.car.offset)).not.toBe(1);
    // The brake: on the first tick the closing test holds, done by the brake.
    expect(closing(at(416).race)).toBe(true);
    expect(closing(at(415).race)).toBe(false);
    expect(at(437).command.brake).toBe(true);
    // The nitro: five overtakes made and a nitro kept, done by a press that starts a nitro.
    expect(at(705).race.overtakes.passes).toBeGreaterThanOrEqual(5);
    expect(at(704).race.overtakes.passes).toBeLessThan(5);
    expect(at(736).race.nitro!.start).toBe(736);
    expect(at(766).tips.done).toEqual(['steer', 'brake', 'nitro']);
    expect(CHECK_TICKS).toBe(30);
  });

  it('shows the brake tip again and again on nothing: once done it never returns in the page (seed 1)', () => {
    const frames = drive(1, 3000, FULL);
    const brakes = timeline(frames).filter((s) => s.endsWith(':brake'));
    expect(brakes).toEqual(['416:brake']);
  });

  it('never shows the brake tip over the steering tip or its check', () => {
    for (const seed of [1, 2, 3, 6, 8]) {
      // The car stays in its lane: the steering tip holds the screen however close a vehicle gets.
      const frames = drive(seed, 1200);
      for (const { tips } of frames.slice(1)) expect(tips.shown?.id).toBe('steer');
      expect(frames.slice(1).some((f) => closing(f.race))).toBe(true);
    }
  });

  it('marks the brake done by a lane change while its tip shows', () => {
    // Seed 1 with the weave but no brake: the car leaves the lane under the tip.
    const frames = drive(1, 1000, { steer: true, weave: true });
    const line = timeline(frames);
    const brake = line.findIndex((s) => s.endsWith(':brake'));
    expect(line[brake + 1]).toMatch(/:brake✓$/);
    const tick = Number(line[brake + 1]!.split(':')[0]);
    expect(frames.slice(0, tick + 1).some((f) => f.command.brake)).toBe(false);
  });

  it('never shows a tip whose action came first: a brake press or a nitro started earlier', () => {
    // The brake held at the start, from tick 1 to 10: no brake tip in the race.
    const path = createRoadPath(1);
    let race = createRace(1, { path });
    let tips = createTips([], race);
    for (let i = 1; i <= 1000; i++) {
      const command = { ...toward(race, path, laneCentre(i > 60 ? 0 : 1)), brake: i <= 10 };
      const next = stepRace(race, command, path);
      tips = stepTips(tips, race, next, command, NO_INPUTS);
      race = next;
      expect(tips.shown?.id).not.toBe('brake');
    }
    expect(tips.done).toContain('brake');
  });

  it('a nitro press during the count does nothing and leaves the nitro tip to come (reviewer note)', () => {
    const frames = drive(1, 1000, { ...FULL, nitroAt: [1, 90, 180] });
    expect(frames[180]!.race.nitro!.start).toBeNull();
    expect(frames[180]!.tips.done).not.toContain('nitro');
    expect(timeline(frames)).toContain('705:nitro');
  });

  it('a nitro started before its tip was due means the tip never shows', () => {
    const frames = drive(1, 1000, { ...FULL, nitroAt: [181] });
    expect(frames[181]!.race.nitro!.start).toBe(181);
    expect(frames[181]!.tips.done).toContain('nitro');
    expect(timeline(frames).some((s) => s.includes('nitro'))).toBe(false);
  });
});

describe('the steer tip waits for the player to steer (FR-004)', () => {
  const NONE: InputCommand = { steer: 0, brake: false };

  /** A race of `ticks` with `commandAt(tick, race)` given on each tick, its tips stepped. */
  function run(
    seed: number,
    ticks: number,
    commandAt: (tick: number, race: RaceState) => InputCommand,
  ): Frame[] {
    const path = createRoadPath(seed);
    let race = createRace(seed, { path });
    let tips = createTips([], race);
    const frames: Frame[] = [{ race, tips, command: NONE }];
    for (let i = 1; i <= ticks && race.result === null; i++) {
      const command = commandAt(i, race);
      const next = stepRace(race, command, path);
      tips = stepTips(tips, race, next, command, NO_INPUTS);
      race = next;
      frames.push({ race, tips, command });
    }
    return frames;
  }

  const startLaneOf = (frames: readonly Frame[]) => laneOf(frames[0]!.race.car.offset);
  /** The first tick the car's centre is nearest another lane than its start lane. */
  const firstLaneChange = (frames: readonly Frame[]) =>
    frames.findIndex((f) => laneOf(f.race.car.offset) !== startLaneOf(frames));

  it('with no command the curve carries the car into another lane, and the tip never gets its check (seeds 1 to 40, up to tick 600)', () => {
    let carried = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const frames = run(seed, 600, () => NONE);
      if (firstLaneChange(frames) > 0) carried += 1;
      for (const { tips, race } of frames.slice(1)) {
        expect(tips.done).not.toContain('steer');
        if (race.result === null && hasControl(race.crash, race.tick)) {
          expect(tips.shown).toMatchObject({ id: 'steer', checkFrom: null });
        }
      }
    }
    // The defect's case: the untouched car does change lanes on the way.
    expect(carried).toBeGreaterThan(30);
  });

  it('a car carried into another lane gets its check on the tick of the first steering command (seeds 1 to 10)', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const carried = firstLaneChange(run(seed, 600, () => NONE));
      expect(carried).toBeGreaterThan(0);
      const at = carried + 5;
      const frames = run(seed, at, (tick) => (tick === at ? { steer: 6, brake: false } : NONE));
      expect(laneOf(frames[at]!.race.car.offset)).not.toBe(startLaneOf(frames));
      expect(frames[at - 1]!.tips.done).not.toContain('steer');
      expect(frames[at - 1]!.tips.shown).toMatchObject({ id: 'steer', checkFrom: null });
      expect(frames[at]!.tips.done).toContain('steer');
      expect(frames[at]!.tips.shown).toMatchObject({ id: 'steer', checkFrom: at });
    }
  });

  it('one early steering tap, then the curve changes the lane: the check comes on the lane change (seeds 1 to 10)', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const frames = run(seed, 600, (tick) => (tick === 10 ? { steer: 6, brake: false } : NONE));
      const change = firstLaneChange(frames);
      expect(change).toBeGreaterThan(10);
      expect(frames[10]!.tips.steered).toBe(true);
      expect(frames[change - 1]!.tips.done).not.toContain('steer');
      expect(frames[change - 1]!.tips.shown).toMatchObject({ id: 'steer', checkFrom: null });
      expect(frames[change]!.tips.done).toContain('steer');
      expect(frames[change]!.tips.shown).toMatchObject({ id: 'steer', checkFrom: change });
    }
  });
});

describe('the brake tip steps in over the nitro tip (FR-003)', () => {
  it('takes the screen from the nitro tip, which comes back after the brake check', () => {
    // A real race state where a slower vehicle closes in (seed 1 at tick 416), with the nitro tip
    // on screen in its place.
    const frames = drive(1, 416, FULL);
    const before = frames[415]!.race;
    const after = frames[416]!.race;
    expect(closing(after)).toBe(true);
    const shownNitro: TipsState = {
      ...createTips(['steer'], before),
      shown: { id: 'nitro', since: 400, checkFrom: null, lane: 1 },
    };
    const none = { steer: 0, brake: false };
    let tips = stepTips(shownNitro, before, after, none, NO_INPUTS);
    expect(tips.shown?.id).toBe('brake');
    expect(tips.stepped).toBe('nitro');
    // The brake: its check, then the nitro tip again.
    tips = stepTips(tips, after, { ...after, tick: 417 }, { steer: 0, brake: true }, NO_INPUTS);
    expect(tips.shown).toMatchObject({ id: 'brake', checkFrom: 417 });
    let tick = 417;
    while (tips.shown?.id === 'brake') {
      tick += 1;
      tips = stepTips(tips, after, { ...after, tick }, none, NO_INPUTS);
    }
    expect(tick).toBe(417 + CHECK_TICKS);
    expect(tips.shown?.id).toBe('nitro');
    expect(tips.stepped).toBeNull();
  });
});

describe('what hides and clears the tips (FR-003, FR-004)', () => {
  it('a crash hides the tip and control brings it back (seed 1, brake tip left on screen)', () => {
    const frames = drive(1, 3000, { steer: true });
    const lost = frames.findIndex(
      (f) => f.tips.shown !== null && !hasControl(f.race.crash, f.race.tick),
    );
    expect(lost).toBeGreaterThan(0);
    const frame = frames[lost]!;
    expect(tipOnScreen(frame.tips, frame.race)).toBeNull();
    const back = frames.findIndex(
      (f, i) => i > lost && hasControl(f.race.crash, f.race.tick) && f.tips.shown !== null,
    );
    expect(tipOnScreen(frames[back]!.tips, frames[back]!.race)?.id).toBe(frame.tips.shown!.id);
  });

  it("a race's result clears the screen (seed 2, busted)", () => {
    const frames = drive(2, 3000, FULL);
    const last = frames[frames.length - 1]!;
    expect(last.race.result?.reason).toBe('busted');
    expect(last.tips.shown).toBeNull();
  });

  it('a race created with a saved best, or a watching page, shows none', () => {
    for (const inputs of [{ due: false }, { watching: true }]) {
      const frames = drive(1, 1000, { ...FULL, inputs });
      expect(frames.every((f) => f.tips.shown === null)).toBe(true);
    }
  });

  it('a tip done never returns after Race again: the done list carries over', () => {
    const first = drive(1, 800, FULL);
    const done = first[first.length - 1]!.tips.done;
    expect(done).toEqual(['steer', 'brake', 'nitro']);
    const again = drive(3, 1500, { ...FULL, done });
    expect(again.every((f) => f.tips.shown === null)).toBe(true);
  });
});

describe('the quick messages tip online (FR-003, US2 scenarios 3 and 4)', () => {
  const ONLINE: Script = { ...FULL, inputs: { online: true } };

  it('comes after steering and the nitro, and goes after 480 ticks on screen with control, without a check', () => {
    const frames = drive(1, 1400, ONLINE);
    const line = timeline(frames);
    expect(line).toContain('766:quick');
    // A crash took control for 60 of its ticks, which do not count.
    expect(line).toContain('1306:-');
    const counted = frames
      .slice(767, 1307)
      .filter((f) => hasControl(f.race.crash, f.race.tick)).length;
    expect(counted).toBe(QUICK_TIP_TICKS);
    expect(line.some((s) => s.startsWith('quick✓'))).toBe(false);
    const after = frames[1306]!.tips;
    expect(after.done).toEqual(['steer', 'brake', 'nitro', 'quick']);
    expect(after.quickTicks).toBe(QUICK_TIP_TICKS);
    expect(line.filter((s) => s.endsWith(':quick'))).toEqual(['766:quick']);
  });

  it('a message sent (in the lobby too) means it never shows', () => {
    const frames = drive(1, 1400, { ...ONLINE, inputs: { online: true, quickSent: true } });
    expect(frames.some((f) => f.tips.shown?.id === 'quick')).toBe(false);
    expect(frames[1]!.tips.done).toContain('quick');
  });

  it('never shows offline', () => {
    const frames = drive(1, 1400, FULL);
    expect(frames.some((f) => f.tips.shown?.id === 'quick')).toBe(false);
  });

  it('the brake tip over the quick tip pauses its 480 ticks', () => {
    const frames = drive(1, 416, FULL);
    const before = frames[415]!.race;
    const after = frames[416]!.race;
    const quick: TipsState = {
      ...createTips(['steer', 'nitro'], before),
      shown: { id: 'quick', since: 300, checkFrom: null, lane: 1 },
      quickTicks: 100,
    };
    const online = { ...NO_INPUTS, online: true };
    let tips = stepTips(quick, before, after, { steer: 0, brake: false }, online);
    expect(tips.shown?.id).toBe('brake');
    expect(tips.stepped).toBe('quick');
    const counted = tips.quickTicks;
    for (let tick = 417; tick < 440; tick++) {
      tips = stepTips(tips, after, { ...after, tick }, { steer: 0, brake: false }, online);
    }
    expect(tips.quickTicks).toBe(counted);
  });
});

describe('the tips as the player has the controls (FR-003)', () => {
  it('names the keys in the keys form, in both languages', () => {
    expect(tipContent('steer', 'keys', 'en', 'left')).toEqual({
      text: 'Steer',
      keys: ['←', '→', 'A', 'D'],
      control: null,
      side: null,
    });
    expect(tipContent('brake', 'keys', 'pt', 'left')).toMatchObject({
      text: 'Frear',
      keys: ['↓', 'S'],
    });
    expect(tipContent('nitro', 'keys', 'en', 'left')).toMatchObject({
      text: 'Nitro on a clear road',
      keys: ['Space'],
    });
    expect(tipContent('nitro', 'keys', 'pt', 'left')).toMatchObject({
      text: 'Nitro com a pista livre',
      keys: ['Espaço'],
    });
    expect(tipContent('quick', 'keys', 'en', 'left')).toMatchObject({
      text: 'Keys 1 to 8: quick messages',
      keys: ['1', '8'],
    });
    expect(tipContent('quick', 'keys', 'pt', 'left').text).toBe(TEXT.pt.tipQuick);
  });

  it('draws the touch control on its side from the brake setting', () => {
    for (const side of ['left', 'right'] as const) {
      const other = side === 'left' ? 'right' : 'left';
      expect(tipContent('steer', 'touch', 'en', side)).toEqual({
        text: 'Drag to steer',
        keys: [],
        control: 'joystick',
        side: other,
      });
      expect(tipContent('brake', 'touch', 'pt', side)).toEqual({
        text: 'Segure para frear',
        keys: [],
        control: 'brake',
        side,
      });
      expect(tipContent('nitro', 'touch', 'en', side)).toMatchObject({ control: 'nitro', side });
    }
    expect(tipContent('steer', 'touch', 'pt', 'left').text).toBe('Arraste para virar');
    expect(tipContent('quick', 'touch', 'en', 'left')).toMatchObject({
      text: 'Quick messages',
      control: 'quick',
    });
    expect(tipContent('quick', 'touch', 'pt', 'left').text).toBe('Mensagens rápidas');
  });
});

/**
 * Spec 050 FR-002, SC-001 and US1 scenario 7: during the player's own pursuit the nitro and quick
 * messages tips are not due; one on screen goes on the hit tick with no check and comes back from
 * the pursuit's end; the quick tip's ticks on screen do not grow; steering and braking keep theirs.
 */
describe('the tips during a pursuit (spec 050 FR-002)', () => {
  const base = createRace(3, { idle: true });
  const NO_KEY: InputCommand = { steer: 0, brake: false };
  const online: TipInputs = { due: true, online: true, watching: false, quickSent: false };
  /** A race at `tick` with 5 overtakes made, a nitro kept and, from `start`, a pursuit. */
  const at = (tick: number, start: number | null): RaceState => ({
    ...base,
    tick,
    overtakes: { ...base.overtakes, passes: 5 },
    police: {
      ...base.police,
      pursuit: start === null ? null : { vehicleId: 9, start, end: start + 900 },
    },
  });
  const step = (tips: TipsState, tick: number, start: number | null, inputs = online) =>
    stepTips(tips, at(tick - 1, start), at(tick, start), NO_KEY, inputs);

  it('drops the nitro tip on the hit tick and brings it back from the end', () => {
    let tips: TipsState = { ...createTips(['steer', 'brake'], base), startLane: 1 };
    tips = step(tips, 400, null);
    expect(tips.shown?.id).toBe('nitro');
    tips = step(tips, 401, 401);
    expect(tips.shown).toBeNull();
    for (let tick = 402; tick < 1301; tick += 50) {
      tips = step(tips, tick, 401);
      expect(tips.shown).toBeNull();
    }
    tips = step(tips, 1301, 401);
    expect(tips.shown?.id).toBe('nitro');
    expect(tips.shown?.checkFrom).toBeNull();
  });

  it('keeps the quick messages tip and its ticks off during the pursuit', () => {
    let tips: TipsState = { ...createTips(['steer', 'brake', 'nitro'], base), startLane: 1 };
    tips = step(tips, 400, null);
    expect(tips.shown?.id).toBe('quick');
    tips = step(tips, 401, null);
    const counted = tips.quickTicks;
    tips = step(tips, 402, 402);
    expect(tips.shown).toBeNull();
    for (let tick = 403; tick < 1302; tick++) tips = step(tips, tick, 402);
    expect(tips.quickTicks).toBe(counted);
    expect(tips.shown).toBeNull();
    tips = step(tips, 1302, 402);
    expect(tips.shown?.id).toBe('quick');
  });

  it('leaves the steer tip due', () => {
    let tips: TipsState = createTips([], base);
    tips = step(tips, 401, 401);
    expect(tips.shown?.id).toBe('steer');
  });
});
