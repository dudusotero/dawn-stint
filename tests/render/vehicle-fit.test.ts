import { describe, expect, it } from 'vitest';
import { VEHICLE_SIZE } from '../../src/core/traffic';
import { footprintScale, modelIndex } from '../../src/render/vehicle-fit';

// The Kenney Car Kit models' own footprints, width × length (research R9).
const MODELS = {
  car: [
    { width: 1.5, length: 2.55 }, // sedan
    { width: 1.3, length: 2.85 }, // hatchback-sports
    { width: 1.5, length: 2.75 }, // taxi
    { width: 1.5, length: 2.7 }, // suv
  ],
  van: [{ width: 1.5, length: 2.75 }],
  truck: [{ width: 1.5, length: 3.25 }], // delivery and delivery-flat
} as const;

describe('fitting a model to a footprint', () => {
  it('draws every model at its kind rule footprint', () => {
    for (const kind of ['car', 'van', 'truck'] as const) {
      const rule = VEHICLE_SIZE[kind];
      for (const model of MODELS[kind]) {
        const scale = footprintScale(model, rule);
        expect(model.width * scale.x).toBeCloseTo(rule.width, 9);
        expect(model.length * scale.z).toBeCloseTo(rule.length, 9);
        expect(scale.y).toBe(scale.x);
      }
    }
  });

  it('picks a model index in range for any id, also negative', () => {
    const seen = new Set<number>();
    for (let id = -300; id < 300; id++) {
      const index = modelIndex(id, 4);
      expect(Number.isInteger(index)).toBe(true);
      expect(index).toBeGreaterThanOrEqual(0);
      expect(index).toBeLessThan(4);
      expect(modelIndex(id, 4)).toBe(index);
      seen.add(index);
    }
    expect(seen.size).toBe(4);
    expect(modelIndex(-7, 1)).toBe(0);
  });
});
