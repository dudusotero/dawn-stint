/** Spec 031 FR-002, SC-002 (US1 scenario 2), spec 036 FR-006: the scoreboard's "Radar 120 · {n} m" warning. */
import { describe, expect, it } from 'vitest';
import { nextTrap, speedShown, trapOf, type Trap } from '../../src/core/police';
import { createRace, stepRace } from '../../src/core/race';
import { createRoadPath } from '../../src/core/road-path';
import { scoreboardTexts } from '../../src/ui/format';
import { radarWarning } from '../../src/ui/radar';
import { TEXT } from '../../src/ui/text';
import { scriptCommand, type TrapScript } from '../core/trap-seeds';

describe('the radar warning (spec 031 FR-002)', () => {
  const trap = trapOf(9, 2) as Trap;

  it('shows from the sign to the pass, red over 120 km/h, green at 120 or less', () => {
    expect(radarWarning(9, trap.signPlace - 0.01, 40, false).shown).toBe(false);
    expect(radarWarning(9, trap.signPlace, 40, false)).toEqual({
      shown: true,
      state: 'over',
      mark: 'warning',
      metres: 300,
    });
    expect(radarWarning(9, trap.place - 0.01, 24.1, false).state).toBe('over');
    expect(radarWarning(9, trap.place - 0.01, 24.09, false)).toEqual({
      shown: true,
      state: 'within',
      mark: 'check',
      metres: 10,
    });
    // The metres round up to a multiple of 10, so the stretch's first tick reads 100.
    expect(radarWarning(9, trap.place - 109.9, 20, false).metres).toBe(110);
    expect(radarWarning(9, trap.place - 100, 20, false).metres).toBe(100);
    expect(radarWarning(9, trap.place - 99.4, 20, false).metres).toBe(100);
    expect(radarWarning(9, trap.place - 90, 20, false).metres).toBe(90);
    // Spec 036: an over stretch stays red after braking, for its own trap only.
    const over = { roadDay: 2, top: 164 };
    expect(radarWarning(9, trap.place - 30, 20, false, over).state).toBe('over');
    expect(radarWarning(9, trap.place - 30, 20, false, { roadDay: 3, top: 164 }).state).toBe(
      'within',
    );
    expect(radarWarning(9, trap.place - 30, 20, false, { roadDay: 2, top: 120 }).state).toBe(
      'within',
    );
    // The pass: the centre at or beyond the trap's place.
    expect(radarWarning(9, trap.place, 40, false).shown).toBe(false);
    // Not after the race has ended.
    expect(radarWarning(9, trap.signPlace + 10, 40, true).shown).toBe(false);
  });

  it('is on the scoreboard in both languages, never while another player is watched', () => {
    const path = createRoadPath(9);
    const race = createRace(9, { startDay: 2, path });
    const at = { ...race, car: { ...race.car, distance: trap.signPlace + 10, speed: 40 } };
    for (const language of ['en', 'pt'] as const) {
      const texts = scoreboardTexts(at, language);
      expect(texts.radar).toBe('over');
      expect(texts.radarText).toBe('Radar 120 · 290 m');
      expect(texts.radarMetres).toBe(290);
      expect(TEXT[language].radarWarning).toBe('Radar 120 · {n} m');
      expect(scoreboardTexts(at, language, false).radar).toBeNull();
    }
  });

  for (const [seed, script] of [
    [9, 'none'],
    [1, 'brake'],
  ] as [number, TrapScript][]) {
    it(`follows the speedometer on every tick from the sign to the pass: seed ${seed}, ${script}`, () => {
      const path = createRoadPath(seed);
      let race = createRace(seed, { startDay: 2, path });
      const first = nextTrap(seed, race.car.distance);
      let braking = false;
      const states = new Set<string>();
      for (let i = 0; i < 12_000 && race.police.lastPass === null && race.result === null; i++) {
        const step = scriptCommand(script, race, first, path, braking);
        braking = step.braking;
        race = stepRace(race, step.command, path);
        const warning = radarWarning(
          seed,
          race.car.distance,
          race.car.speed,
          race.result !== null,
          race.police.stretch,
        );
        const between = race.car.distance >= first.signPlace && race.car.distance < first.place;
        expect(warning.shown).toBe(between);
        if (between) {
          const spoiled = (race.police.stretch?.top ?? 0) > 120;
          const over = spoiled || speedShown(race.car.speed) > 120;
          expect(warning.state).toBe(over ? 'over' : 'within');
          expect(warning.mark).toBe(over ? 'warning' : 'check');
          states.add(warning.state as string);
        }
      }
      expect(race.police.lastPass).not.toBeNull();
      expect(radarWarning(seed, race.car.distance, race.car.speed, false).shown).toBe(false);
      expect(states.has('over')).toBe(true);
      if (script === 'brake') expect(states.has('within')).toBe(true);
    });
  }
});
