/**
 * The cars a player can choose from (spec 022 FR-001): an identifier, and the asset manifest's keys
 * of the model and the engine. A choice changes the look and the engine's sound only: no rule of the
 * race holds or reads it. The relay reads this file too, so it imports types only.
 */
import type { CarVisualKey, EngineKey } from './manifest';

/** Every car in the order they are stepped through; the first one is the default. */
export const CAR_IDS = ['earlyRiser', 'heavyweight', 'violetHour'] as const;
export type CarId = (typeof CAR_IDS)[number];

export interface Car {
  readonly visual: CarVisualKey;
  readonly engine: EngineKey;
}

export const CARS: Readonly<Record<CarId, Car>> = Object.freeze({
  earlyRiser: Object.freeze({ visual: 'car.earlyRiser', engine: 'engine.four' }),
  heavyweight: Object.freeze({ visual: 'car.heavyweight', engine: 'engine.eight' }),
  violetHour: Object.freeze({ visual: 'car.violetHour', engine: 'engine.six' }),
});

/** `value` as a car: the first one for a missing or unknown value. */
export function carOr(value: unknown): CarId {
  return CAR_IDS.find((id) => id === value) ?? CAR_IDS[0];
}

/** The car `by` places after `from`, round from the last to the first and back. */
export function steppedCar(from: CarId, by: 1 | -1): CarId {
  const at = CAR_IDS.indexOf(from) + by + CAR_IDS.length;
  return CAR_IDS[at % CAR_IDS.length] ?? CAR_IDS[0];
}
