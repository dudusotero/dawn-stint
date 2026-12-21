import { describe, expect, it } from 'vitest';
import { ASSETS } from '../../src/assets/manifest';
import { VEHICLE_SIZE } from '../../src/core/traffic';
import { footprintScale, modelIndex } from '../../src/render/vehicle-fit';
import { boxOf } from './model-colors';

// Every traffic model of the manifest with its own footprint, width × length, read from its file.
const KINDS = ['car', 'van', 'truck'] as const;
const MODELS = Object.fromEntries(
  KINDS.map((kind) => {
    const source = ASSETS[`vehicle.${kind}`];
    if (source.kind !== 'gltf-set') throw new Error(`vehicle.${kind} must be a gltf-set`);
    return [
      kind,
      source.urls.map((url) => {
        const { min, max } = boxOf(url);
        return { url, width: max[0]! - min[0]!, length: max[2]! - min[2]! };
      }),
    ];
  }),
) as Record<(typeof KINDS)[number], { url: string; width: number; length: number }[]>;

describe('fitting a model to a footprint', () => {
  it('draws every model at its kind rule footprint', () => {
    // 6 cars, 3 vans and 4 trucks (spec 024 SC-001).
    expect(KINDS.map((kind) => MODELS[kind].length)).toEqual([6, 3, 4]);
    for (const kind of KINDS) {
      const rule = VEHICLE_SIZE[kind];
      for (const model of MODELS[kind]) {
        const scale = footprintScale(model, rule);
        expect(model.width * scale.x, model.url).toBeCloseTo(rule.width, 9);
        expect(model.length * scale.z, model.url).toBeCloseTo(rule.length, 9);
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
