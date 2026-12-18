import { describe, expect, it } from 'vitest';
import { CARS, CAR_IDS, carOr, steppedCar } from '../../src/assets/cars';
import { CAR_NAME } from '../../src/ui/text';

describe('the player’s cars (spec 022 FR-001)', () => {
  it('are three, each with a model, an engine and a name of its own', () => {
    expect(CAR_IDS).toEqual(['earlyRiser', 'heavyweight', 'violetHour']);
    expect(CARS).toEqual({
      earlyRiser: { visual: 'car.earlyRiser', engine: 'engine.four' },
      heavyweight: { visual: 'car.heavyweight', engine: 'engine.eight' },
      violetHour: { visual: 'car.violetHour', engine: 'engine.six' },
    });
    expect(CAR_IDS.map((id) => [CAR_NAME.en[id], CAR_NAME.pt[id]])).toEqual([
      ['Early Riser', 'Madrugador'],
      ['Heavyweight', 'Peso-pesado'],
      ['Violet Hour', 'Hora Violeta'],
    ]);
  });

  it('are known by their identifiers; anything else is the first one', () => {
    for (const id of CAR_IDS) expect(carOr(id)).toBe(id);
    for (const value of [undefined, null, '', 'EarlyRiser', 'spaceship', 1, {}, ['violetHour']])
      expect(carOr(value)).toBe('earlyRiser');
  });

  it('are stepped through in their order and round, both ways', () => {
    expect(CAR_IDS.map((id) => steppedCar(id, 1))).toEqual([
      'heavyweight',
      'violetHour',
      'earlyRiser',
    ]);
    for (const id of CAR_IDS) expect(steppedCar(steppedCar(id, 1), -1)).toBe(id);
  });
});
