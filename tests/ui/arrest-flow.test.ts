/**
 * Spec 028 FR-005, FR-006, SC-003, User Story 2 scenario 2: the arrest scene runs in the loop's
 * ticks after a bust, a skip at any tick gives the same result and best, the best is saved once
 * before the scene, nothing is earned during it, and a tap's result takes the tap guard.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { trackRace, trackTick, type AchievementId } from '../../src/core/achievements';
import { isBetterResult, type RaceResult } from '../../src/core/days';
import { createRace, stepRace, type RaceState } from '../../src/core/race';
import { createRoadPath } from '../../src/core/road-path';
import { trafficBetween } from '../../src/core/traffic';
import { createLoop, raceDrive } from '../../src/loop';
import { SCENE_TICKS } from '../../src/render/arrest';
import type { CarPose } from '../../src/render/stage';
import {
  SKIP_CLICK_MS,
  createSkipPointer,
  endStep,
  skipClick,
  skipPointerDown,
  skipPointerUp,
} from '../../src/ui/arrest-flow';
import { createScreenState, reduceScreen } from '../../src/ui/screens';

let pending: FrameRequestCallback | undefined;
function frame(now: number): void {
  const callback = pending;
  pending = undefined;
  callback?.(now);
}

beforeEach(() => {
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    pending = callback;
    return 1;
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  pending = undefined;
});

/**
 * Seed 20 driven in a paused loop to its bust, as `?debug=1` steps it: with no key, busted at 2145;
 * with the brake held from the tick after its hit at 1891 (spec 030), busted at 2083. Seed 22 (2249,
 * and 1796 after its hit at 1594) until spec 049 moved its busts, seed 121 until spec 048.
 */
function busted(brakeAfterHit = false) {
  const poses: CarPose[] = [];
  const stage = {
    draw: (pose: CarPose) => void poses.push({ ...pose }),
    redraw: () => undefined,
    isReady: () => true,
  };
  const path = createRoadPath(20);
  let tracking = trackRace(createRace(20, { path }));
  const earned: [number, AchievementId][] = [];
  let tick = 0;
  const drive = raceDrive(
    createRace(20, { path }),
    path,
    { command: () => ({ steer: 0, brake: brakeAfterHit && tick >= 1891 }) },
    (before: RaceState, after: RaceState) => {
      tick = after.tick;
      const step = trackTick(tracking, before, after);
      tracking = step.tracking;
      for (const id of step.earned) earned.push([after.tick, id]);
    },
  );
  const loop = createLoop({ stage });
  loop.pause();
  loop.setDrive(drive);
  loop.start();
  frame(0);
  loop.step(brakeAfterHit ? 2083 : 2145);
  return { loop, poses, earned };
}

/** The page's end handling, frame by frame (`main.ts` `checkRaceEnd`): the saves and the opening. */
function pageEnd(
  loop: ReturnType<typeof createLoop>,
  skippedByTap: boolean,
  best: RaceResult | null,
) {
  let saved = false;
  let saves = 0;
  let kept = best;
  return {
    frame(): boolean {
      const ended = loop.state()!.result!;
      const step = endStep(saved, loop.arrest(), skippedByTap);
      if (step.save) {
        saved = true;
        saves += 1;
        if (isBetterResult(ended, kept)) kept = ended;
      }
      return step.open;
    },
    saves: () => saves,
    best: () => kept,
  };
}

describe('the arrest scene in the loop (FR-005, SC-003)', () => {
  it('starts on the busting tick, runs 180 loop ticks, none while frozen, the race state fixed', () => {
    const { loop, poses } = busted();
    const race = loop.state()!;
    expect([race.tick, race.result?.reason]).toEqual([2145, 'busted']);
    const frozen = JSON.stringify(race);
    const scene = loop.arrest()!;
    expect([scene.k, scene.bustTick, scene.over]).toEqual([0, 2145, false]);
    // Frozen: frames while paused advance nothing.
    frame(1000);
    frame(2000);
    expect(scene.k).toBe(0);
    for (let k = 1; k <= SCENE_TICKS + 5; k++) {
      loop.step(1);
      expect(scene.k).toBe(Math.min(k, SCENE_TICKS));
      expect(JSON.stringify(loop.state())).toBe(frozen);
      // The world drawn at the bust's tick plus the scene's.
      expect(poses.at(-1)!.tick).toBe(2145 + Math.min(k, SCENE_TICKS));
    }
    expect(scene.over).toBe(true);
    expect(scene.skipped).toBe(false);
    expect(poses.at(-1)!.arrest?.speed).toBe(0);
  });

  it('a skip at scene tick 0, 30 or 179 gives the same result and best as none; saved once, before tick 1', () => {
    const outcomes: string[] = [];
    for (const skipAt of [null, 0, 30, 179]) {
      const { loop, earned } = busted();
      const page = pageEnd(loop, skipAt !== null, null);
      // The frame after the bust saves the best and waits for the scene.
      expect(page.frame()).toBe(false);
      expect(page.saves()).toBe(1);
      expect(loop.arrest()!.k).toBe(0);
      const before = earned.length;
      let opened = false;
      for (let k = 0; k <= SCENE_TICKS && !opened; k++) {
        if (k === skipAt) loop.skipArrest();
        opened = page.frame();
        if (!opened) loop.step(1);
      }
      expect(opened).toBe(true);
      expect(page.saves()).toBe(1);
      // Nothing earned during the scene.
      expect(earned.length).toBe(before);
      expect(loop.arrest()!.skipped).toBe(skipAt !== null);
      outcomes.push(JSON.stringify({ result: loop.state()!.result, best: page.best() }));
    }
    expect(new Set(outcomes).size).toBe(1);
  });

  it('spec 030: a scene that rolls on lasts `stop + 60` ticks, and a skip at 30 or at `stop` gives the same result and best', () => {
    const outcomes: string[] = [];
    let length = 0;
    for (const skipAt of [null, 30, 'stop'] as const) {
      const { loop } = busted(true);
      const race = loop.state()!;
      expect([race.tick, race.result?.reason]).toEqual([2083, 'busted']);
      const frozen = JSON.stringify(race);
      const scene = loop.arrest()!;
      expect(scene.today).toBe(false);
      expect(scene.length).toBe(scene.stop + 60);
      expect(scene.length).toBeGreaterThan(SCENE_TICKS);
      expect(scene.length).toBeLessThanOrEqual(300);
      length = scene.length;
      const page = pageEnd(loop, false, null);
      let opened = false;
      let ticks = 0;
      for (let k = 0; k <= scene.length && !opened; k++) {
        if (k === (skipAt === 'stop' ? scene.stop : skipAt)) loop.skipArrest();
        opened = page.frame();
        if (!opened) {
          loop.step(1);
          ticks += 1;
          expect(JSON.stringify(loop.state())).toBe(frozen);
        }
      }
      expect(opened).toBe(true);
      if (skipAt === null) expect(ticks).toBe(scene.length);
      outcomes.push(JSON.stringify({ result: loop.state()!.result, best: page.best() }));
    }
    expect(length).toBeGreaterThan(0);
    expect(new Set(outcomes).size).toBe(1);
  });

  it('a tap that skips gives the result the tap guard; a key does not', () => {
    const { loop } = busted();
    loop.skipArrest();
    expect(endStep(true, loop.arrest(), true)).toEqual({
      save: false,
      open: true,
      tap: true,
      fade: true,
    });
    expect(endStep(true, loop.arrest(), false).tap).toBe(false);
    // A race ended with no scene (a sunrise) opens at once, with no fade.
    expect(endStep(false, null, false)).toEqual({
      save: true,
      open: true,
      tap: false,
      fade: false,
    });
    const racing = { ...createScreenState(0), screen: 'race' as const };
    const tapped = reduceScreen(racing, { kind: 'raceEnded', tap: true }).state;
    expect([tapped.screen, tapped.tapGuard]).toEqual(['result', true]);
    // A pointer press on its first button within 400 ms does nothing (and within 700 ms, any press).
    const early = reduceScreen({ ...tapped, now: tapped.openedAt + 100 }, {
      kind: 'pointer',
      phase: 'down',
      button: tapped.highlighted,
      by: 'tap',
    } as never).state;
    expect([early.pressed, early.armed]).toEqual([null, null]);
    // And after the guard it is a press as on any result screen.
    const later = reduceScreen(
      { ...tapped, now: tapped.openedAt + 800 },
      {
        kind: 'pointer',
        phase: 'down',
        pointerId: 1,
        pointerType: 'touch',
        button: tapped.highlighted,
      },
    ).state;
    expect(later.armed).not.toBeNull();
  });
});

describe('online, the scene follows the room clock (FR-007, SC-006 unit part)', () => {
  it('the bust ends the race on its tick; the scene counts the clock and is over for a page shown again late', () => {
    const path = createRoadPath(20);
    let now = 0;
    const ends: number[] = [];
    const loop = createLoop({
      stage: { draw: () => undefined, redraw: () => undefined, isReady: () => true },
    });
    loop.setDrive({
      state: createRace(20, { path }),
      path,
      step: (current) => {
        const next = stepRace(current, { steer: 0, brake: false }, path);
        // What the page reports to the room: the end on the busting tick itself.
        if (current.result === null && next.result !== null) ends.push(next.tick);
        return next;
      },
      clock: () => now,
    });
    loop.start();
    now = 2145.5;
    frame(0);
    expect(ends).toEqual([2145]);
    expect(loop.arrest()?.k).toBe(0);
    now = 2175.2;
    frame(16);
    expect(loop.arrest()?.k).toBe(30);
    expect(loop.arrest()?.over).toBe(false);
    // A page hidden through the scene's end finds it over when shown again: watching follows.
    now = 2507;
    frame(5000);
    expect(loop.arrest()?.k).toBe(SCENE_TICKS);
    expect(loop.arrest()?.over).toBe(true);
    expect(ends).toEqual([2145]);
  });

  it('spec 030: a longer scene ends on the room clock at `stop + 60`, the end sent on the busting tick', () => {
    const path = createRoadPath(20);
    let now = 0;
    const ends: number[] = [];
    const loop = createLoop({
      stage: { draw: () => undefined, redraw: () => undefined, isReady: () => true },
    });
    loop.setDrive({
      state: createRace(20, { path }),
      path,
      step: (current) => {
        const next = stepRace(current, { steer: 0, brake: current.tick >= 1891 }, path);
        if (current.result === null && next.result !== null) ends.push(next.tick);
        return next;
      },
      clock: () => now,
    });
    loop.start();
    now = 2083.5;
    frame(0);
    expect(ends).toEqual([2083]);
    const scene = loop.arrest()!;
    expect(scene.length).toBeGreaterThan(SCENE_TICKS);
    now = 2083 + scene.length - 1;
    frame(16);
    expect(scene.over).toBe(false);
    now = 2083 + scene.length + 0.2;
    frame(32);
    expect([scene.k, scene.over]).toEqual([scene.length, true]);
    expect(ends).toEqual([2083]);
  });
});

describe('the skipping pointer (FR-006)', () => {
  it('swallows its own release and the click that follows, and nothing after', () => {
    const s = createSkipPointer();
    expect(skipPointerDown(s, 7, true)).toBe(true);
    expect(skipPointerUp(s, 7, 1000, false)).toBe(true);
    expect(skipClick(s, 1010, 1)).toBe(true);
    expect(skipClick(s, 1020, 1)).toBe(false);
  });

  it('a dragged touch (release, no click) never swallows a later keyboard click or a late one', () => {
    const s = createSkipPointer();
    skipPointerDown(s, 7, true);
    skipPointerUp(s, 7, 1000, false);
    expect(skipClick(s, 1100, 0)).toBe(false);
    skipPointerDown(s, 8, true);
    skipPointerUp(s, 8, 2000, false);
    expect(skipClick(s, 2000 + SKIP_CLICK_MS + 1, 1)).toBe(false);
  });

  it('a cancelled touch leaves nothing set', () => {
    const s = createSkipPointer();
    skipPointerDown(s, 7, true);
    expect(skipPointerUp(s, 7, 1000, true)).toBe(true);
    expect(s).toEqual({ id: null, releasedAt: null });
    expect(skipClick(s, 1001, 1)).toBe(false);
  });

  it('a second finger neither clears it nor is stopped once the scene is over', () => {
    const s = createSkipPointer();
    skipPointerDown(s, 7, true);
    expect(skipPointerDown(s, 9, false)).toBe(false);
    expect(skipPointerUp(s, 9, 1000, false)).toBe(false);
    expect(skipPointerUp(s, 7, 1005, false)).toBe(true);
    expect(skipClick(s, 1010, 1)).toBe(true);
  });
});

describe('the vehicles the scene moves (spec 054 SC-003, FR-007)', () => {
  /** The moved vehicles of the last pose drawn, as text. */
  const movedNow = (poses: CarPose[]) => JSON.stringify(poses.at(-1)!.arrest?.moved ?? null);

  it('frame 0 draws every vehicle at its rule place; the race and the rules’ traffic stay the bust’s', () => {
    const { loop, poses } = busted(true);
    const race = loop.state()!;
    const frozen = JSON.stringify(race);
    const scene = loop.arrest()!;
    expect(scene.traffic).not.toBeNull();
    expect(scene.traffic!.movedCount).toBe(0);
    const rules = JSON.stringify(
      trafficBetween(
        race.traffic!,
        race.tick + 60,
        race.car.distance - 50,
        race.car.distance + 200,
      ),
    );
    let moved = 0;
    for (let k = 1; k <= scene.length; k++) {
      loop.step(1);
      expect(JSON.stringify(loop.state())).toBe(frozen);
      moved = Math.max(moved, poses.at(-1)!.arrest?.moved.length ?? 0);
    }
    expect(moved).toBeGreaterThan(0);
    expect(
      JSON.stringify(
        trafficBetween(
          race.traffic!,
          race.tick + 60,
          race.car.distance - 50,
          race.car.distance + 200,
        ),
      ),
    ).toBe(rules);
  });

  for (const skipAt of [30, 'stop'] as const) {
    it(`a skip at ${skipAt} keeps every moved vehicle where it was on every later frame`, () => {
      const { loop, poses } = busted(true);
      const scene = loop.arrest()!;
      const at = skipAt === 'stop' ? scene.stop : skipAt;
      loop.step(at);
      loop.skipArrest();
      loop.step(1);
      const kept = movedNow(poses);
      for (let i = 0; i < 20; i++) {
        loop.step(1);
        expect(movedNow(poses)).toBe(kept);
      }
      expect(poses.at(-1)!.tick).toBe(scene.bustTick + at);
    });
  }

  it('the same bust plays the same scene: nothing of it depends on the drawing (Reduce effects included)', () => {
    const scenes = [0, 1].map(() => {
      const { loop, poses } = busted(true);
      const scene = loop.arrest()!;
      const frames: string[] = [];
      for (let k = 1; k <= scene.length; k++) {
        loop.step(1);
        frames.push(movedNow(poses));
      }
      return JSON.stringify({ plan: [scene.side, scene.wait, scene.stop], frames });
    });
    expect(scenes[0]).toBe(scenes[1]);
  });

  it('a new drive (watching, online) drops the scene and everything it moved', () => {
    const { loop } = busted(true);
    loop.step(60);
    expect(loop.arrest()).not.toBeNull();
    const path = createRoadPath(20);
    loop.setDrive(
      raceDrive(createRace(20, { path }), path, { command: () => ({ steer: 0, brake: false }) }),
    );
    expect(loop.arrest()).toBeNull();
  });
});
