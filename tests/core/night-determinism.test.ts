import { describe, expect, it } from 'vitest';
import { TICKS_PER_SECOND } from '../../src/core/car';
import { DAY_TICKS, offsetForShare } from '../../src/core/day-clock';
import { createRace, stepRace, type InputCommand, type RaceState } from '../../src/core/race';
import { createRoadPath } from '../../src/core/road-path';
import { beamLevelAt } from '../../src/render/beam';
import { skyAt } from '../../src/render/day-sky';
import { brakeLightsOn } from '../../src/render/lamps';
import { darkened, nightShare } from '../../src/render/night';
import { parseSettings, serializeSettings, defaultSettings } from '../../src/ui/settings';

/** A fixed, varied command per tick: weaving, with the brake held now and then. */
function command(tick: number): InputCommand {
  const phase = tick % 600;
  const steer = phase < 150 ? 3 : phase < 300 ? 0 : phase < 450 ? -3 : 0;
  return { steer, brake: tick % 997 < 60 };
}

/**
 * Steps a race a whole day while computing everything the night draws from it, at a debug day
 * offset and a Reduce effects setting the rules never see (spec 008 FR-006).
 */
function playDay(seed: number, offsetShare: number, reduceEffects: boolean): RaceState[] {
  const path = createRoadPath(seed);
  const offset = offsetForShare(0, offsetShare);
  const settings = parseSettings(serializeSettings({ ...defaultSettings(['en']), reduceEffects }), [
    'en',
  ]);
  let race = createRace(seed);
  const samples: RaceState[] = [];
  for (let i = 0; i < DAY_TICKS; i++) {
    race = stepRace(race, command(race.tick), path);
    const seconds = ((race.tick + offset) % DAY_TICKS) / TICKS_PER_SECOND;
    const share = nightShare(seconds);
    darkened(skyAt(seconds).light.level, share);
    beamLevelAt(10, 0, share);
    expect(settings.reduceEffects).toBe(reduceEffects);
    brakeLightsOn(race.lastCommand.brake, true);
    if (race.tick % 600 === 0) samples.push(structuredClone(race));
  }
  return samples;
}

describe('the night changes no rule (FR-006, SC-001)', () => {
  it('gives deep-equal race states and results at every 600th tick, day offset 0 or 0.8, Reduce effects off or on', () => {
    // Seed 4: seed 3's weaving car is busted by the police (spec 026) before the day ends, so is
    // seed 1's since spec 048 and seed 2's (at 4 588) since spec 049.
    const plain = playDay(4, 0, false);
    expect(plain).toHaveLength(DAY_TICKS / 600);
    expect(playDay(4, 0.8, false)).toEqual(plain);
    expect(playDay(4, 0, true)).toEqual(plain);
    expect(playDay(4, 0.8, true)).toEqual(plain);
    const last = plain[plain.length - 1] as RaceState;
    expect(last.tick).toBe(DAY_TICKS);
  });
});
