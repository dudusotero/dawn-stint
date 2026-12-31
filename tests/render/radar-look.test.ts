/** Spec 037 SC-001 (with spec 031 FR-002 and spec 036 FR-006): the radar's state, the beam and the photo. */
import { describe, expect, it } from 'vitest';
import {
  OFFICER_BEFORE,
  OFFICER_OFFSET,
  nextTrap,
  speedShown,
  trapOf,
  type Trap,
} from '../../src/core/police';
import { createRace, stepRace } from '../../src/core/race';
import { createRoadPath } from '../../src/core/road-path';
import {
  BEAM_APEX,
  BEAM_FAR_WIDTH,
  BEAM_LIFT,
  PHOTO_IN_TICKS,
  PHOTO_TICKS,
  RADAR_BEAM_STRENGTH,
  createRadarLook,
  photoLook,
  photoMoment,
  radarBeamLook,
  radarLook,
} from '../../src/render/radar-look';
import { scriptCommand, type TrapScript } from '../core/trap-seeds';

const look = (
  seed: number,
  distance: number,
  speed: number,
  ended = false,
  stretch: { roadDay: number; top: number } | null = null,
) => ({ ...radarLook(createRadarLook(), seed, distance, speed, ended, stretch, null, 0) });

describe('the radar look (spec 037 FR-001, FR-003)', () => {
  const trap = trapOf(9, 2) as Trap;

  it('shows from the sign to the pass, red over 120 km/h, green at 120 or less', () => {
    expect(look(9, trap.signPlace - 0.01, 40).shown).toBe(false);
    expect(look(9, trap.signPlace, 40)).toEqual({
      shown: true,
      roadDay: 2,
      state: 'over',
      mark: 'warning',
      metres: 300,
    });
    expect(look(9, trap.place - 0.01, 24.1).state).toBe('over');
    expect(look(9, trap.place - 0.01, 24.09)).toMatchObject({ state: 'within', metres: 10 });
    // The metres round up to a multiple of 10 (spec 036 plan D7), so the stretch's first tick reads 100.
    expect(look(9, trap.place - 109.9, 20).metres).toBe(110);
    expect(look(9, trap.place - 100, 20).metres).toBe(100);
    expect(look(9, trap.place - 99.4, 20).metres).toBe(100);
    // An over stretch stays red after braking, for its own trap only.
    expect(look(9, trap.place - 30, 20, false, { roadDay: 2, top: 164 }).state).toBe('over');
    expect(look(9, trap.place - 30, 20, false, { roadDay: 3, top: 164 }).state).toBe('within');
    expect(look(9, trap.place - 30, 20, false, { roadDay: 2, top: 120 }).state).toBe('within');
    expect(look(9, trap.place, 40).shown).toBe(false);
    expect(look(9, trap.signPlace + 10, 40, true).shown).toBe(false);
  });

  it('takes the line tick from the pass record, at 0 m', () => {
    const pass = { tick: 500, roadDay: 2, shown: 100, top: 164, reward: 0 };
    const out = createRadarLook();
    radarLook(out, 9, trap.place + 0.5, 20, false, null, pass, 500);
    expect(out).toEqual({ shown: true, roadDay: 2, state: 'over', mark: 'warning', metres: 0 });
    radarLook(out, 9, trap.place + 0.5, 20, false, null, { ...pass, top: 111 }, 500);
    expect(out.state).toBe('within');
    radarLook(out, 9, trap.place + 1, 20, false, null, pass, 501);
    expect(out.shown).toBe(false);
  });

  for (const [seed, day, script] of [
    [9, 2, 'none'],
    // Seed 9's day-3 brake run meets the barrier before the sign since spec 048, never over 120.
    [17, 3, 'brake'],
  ] as [number, number, TrapScript][]) {
    it(`follows spec 036's state on every tick from the sign to the line: seed ${seed} day ${day}, ${script}`, () => {
      const path = createRoadPath(seed);
      let race = createRace(seed, { startDay: day, path });
      const first = nextTrap(seed, race.car.distance);
      let braking = false;
      const states = new Set<string>();
      let lastMetres = Infinity;
      let spoiled = false;
      const out = createRadarLook();
      for (let i = 0; i < 12_000 && race.police.lastPass === null && race.result === null; i++) {
        const step = scriptCommand(script, race, first, path, braking);
        braking = step.braking;
        race = stepRace(race, step.command, path);
        const { car, police } = race;
        radarLook(
          out,
          seed,
          car.distance,
          car.speed,
          race.result !== null,
          police.stretch,
          police.lastPass,
          race.tick,
        );
        const between = car.distance >= first.signPlace && car.distance < first.place;
        const line = police.lastPass?.tick === race.tick;
        expect(out.shown).toBe(between || line);
        if (!out.shown) continue;
        if ((police.stretch?.top ?? 0) > 120) spoiled = true;
        const over = line
          ? (police.lastPass?.top ?? 0) > 120
          : spoiled || speedShown(car.speed) > 120;
        expect(out.state).toBe(over ? 'over' : 'within');
        expect(out.mark).toBe(over ? 'warning' : 'check');
        // Once spoiled, red to the line.
        if (spoiled) expect(out.state).toBe('over');
        expect(out.metres).toBeLessThanOrEqual(lastMetres);
        expect((out.metres as number) % 10).toBe(0);
        lastMetres = out.metres as number;
        states.add(out.state as string);
      }
      expect(race.police.lastPass).not.toBeNull();
      expect(lastMetres).toBe(0);
      expect(states.has('over')).toBe(true);
      if (script === 'none') expect(race.police.lastPass?.top).toBeGreaterThan(120);
      else expect(states.has('within')).toBe(true);
      if (script === 'brake') expect(race.police.lastPass?.top).toBeLessThanOrEqual(120);
    });
  }
});

describe('the beam and the photo (spec 037 FR-001, FR-005)', () => {
  it('lies on the road from under the radar gun, 1.5 to 3 m wide at the far side (plan D4)', () => {
    // The gun is 0.16 m toward the road and 0.5 m toward the cars from the officer (officer-mesh.ts).
    expect(BEAM_APEX.x).toBeCloseTo(OFFICER_OFFSET + 0.16);
    expect(BEAM_APEX.z).toBeCloseTo(-OFFICER_BEFORE - 0.5);
    expect(BEAM_FAR_WIDTH).toBeGreaterThanOrEqual(1.5);
    expect(BEAM_FAR_WIDTH).toBeLessThanOrEqual(3);
    expect(BEAM_LIFT).toBeGreaterThan(0.04);
  });

  it('pulses gently and is steady with Reduce effects', () => {
    const strengths = Array.from({ length: 60 }, (_, t) => radarBeamLook(t, false).strength);
    expect(Math.max(...strengths)).toBeCloseTo(RADAR_BEAM_STRENGTH);
    expect(Math.min(...strengths)).toBeCloseTo(RADAR_BEAM_STRENGTH * 0.8, 2);
    for (let t = 0; t < 60; t++) {
      expect(radarBeamLook(t, true)).toEqual({ strength: RADAR_BEAM_STRENGTH, steady: true });
    }
  });

  it('shows the photo for exactly PHOTO_TICKS from the fine, wiping in, never moving when reduced', () => {
    const fine = { tick: 1000 };
    expect(photoLook(fine, 999, false).shown).toBe(false);
    expect(photoLook(fine, 1000, false)).toMatchObject({
      shown: true,
      ticksLeft: 120,
      moving: true,
    });
    expect(photoLook(fine, 1000 + PHOTO_IN_TICKS, false)).toMatchObject({
      reveal: 1,
      moving: false,
    });
    expect(photoLook(fine, 1000 + PHOTO_TICKS - 1, false).shown).toBe(true);
    expect(photoLook(fine, 1000 + PHOTO_TICKS, false).shown).toBe(false);
    expect(PHOTO_TICKS).toBe(120);
    for (let t = 1000; t < 1000 + PHOTO_TICKS; t++) {
      expect(photoLook(fine, t, true)).toMatchObject({ shown: true, reveal: 1, moving: false });
    }
    expect(photoLook(null, 5, false).shown).toBe(false);
  });
});

describe('the photo is copied under interpolated draws (spec 037 FR-005)', () => {
  it('waits on a draw before the fine tick and takes it on the first draw at or after it', () => {
    const fineTick = 15_130;
    // The loop draws between the last two ticks: the first draw after the fine's tick is in [N − 1, N).
    let taken: number | null = null;
    let seen = false;
    for (const tick of [15_129.2, 15_129.6, 15_129.95, 15_130.3, 15_130.7, 15_131.1]) {
      const moment = photoMoment(tick, fineTick);
      if (seen) continue;
      if (moment === 'early') continue;
      seen = true;
      if (moment === 'take') taken = tick;
    }
    expect(taken).toBe(15_130.3);
    expect(photoMoment(15_129.999, fineTick)).toBe('early');
    expect(photoMoment(fineTick, fineTick)).toBe('take');
    expect(photoMoment(fineTick + PHOTO_TICKS - 0.01, fineTick)).toBe('take');
    expect(photoMoment(fineTick + PHOTO_TICKS, fineTick)).toBe('late');
  });
});
