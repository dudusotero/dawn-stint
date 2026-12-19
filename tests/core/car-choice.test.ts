import { describe, expect, it } from 'vitest';
import { CARS, CAR_IDS, type CarId } from '../../src/assets/cars';
import { characterOf, settledEngine, stepEngine } from '../../src/audio/engine-drive';
import { autopilotCommand } from '../../src/core/autopilot';
import { createRace, stepRace } from '../../src/core/race';
import { createRoadPath } from '../../src/core/road-path';

const CORE: Record<string, string> = import.meta.glob('/src/core/*.ts', {
  query: '?raw',
  import: 'default',
  eager: true,
});

/** Every state of a race day with the engine of `car` running beside it, as the page has it. */
function day(car: CarId): { states: string[]; topRevs: number } {
  const path = createRoadPath(7);
  const character = characterOf(CARS[car].engine);
  let race = createRace(7, { path });
  let engine = settledEngine(character, race.car.speed);
  let topRevs = 0;
  const states = [JSON.stringify(race)];
  for (let tick = 0; tick < 10_800; tick++) {
    const next = stepRace(race, autopilotCommand(race.car, path), path);
    engine = stepEngine(character, engine, race.car.speed, next.car.speed);
    topRevs = Math.max(topRevs, engine.revs);
    race = next;
    states.push(JSON.stringify(race));
  }
  return { states, topRevs };
}

describe('the rules take no car (spec 022 FR-001, SC-001, US2-1)', () => {
  it('no file of the core reads the assets, the settings or the sounds', () => {
    expect(Object.keys(CORE).length).toBeGreaterThan(10);
    for (const [file, text] of Object.entries(CORE))
      expect(text, file).not.toMatch(/from '\.\.\/(assets|ui|audio|render|net|save)/);
  });

  it('a race day is the same tick for tick whichever car is chosen', () => {
    const [first, ...others] = CAR_IDS.map(day);
    expect(first!.states).toHaveLength(10_801);
    for (const other of others) {
      expect(other.topRevs).not.toBe(first!.topRevs);
      expect(other.states.findIndex((state, i) => state !== first!.states[i])).toBe(-1);
    }
  });
});
