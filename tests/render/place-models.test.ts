/**
 * Spec 042 FR-003, FR-006, SC-003: the places' models are built in code from their manifest keys,
 * fitted to the unit box, and every colour they carry is a palette swatch of the base or of their
 * place's table.
 */
import { describe, expect, it } from 'vitest';
import { swatch } from '../../src/assets/palette';
import { ASSETS } from '../../src/assets/manifest';
import { PLACE_KINDS } from '../../src/core/place-scenery';
import { PAINTS_USED } from '../../src/render/place-models/parts';
import { PLACE_KEYS, buildPlaceModel } from '../../src/render/place-models';

describe('the places’ models (spec 042 FR-003, FR-006)', () => {
  const built = PLACE_KINDS.map((kind) => ({ kind, variants: buildPlaceModel(kind) }));

  it('builds every kind from a code key of the manifest', () => {
    for (const kind of PLACE_KINDS) {
      const source = ASSETS[PLACE_KEYS[kind]];
      expect(source.kind).toBe('code');
    }
    for (const { variants } of built) expect(variants.length).toBeGreaterThan(0);
  });

  it('fits each variant to the unit box standing on the ground', () => {
    for (const { kind, variants } of built) {
      for (const geometry of variants) {
        geometry.computeBoundingBox();
        const box = geometry.boundingBox!;
        expect(box.min.y, kind).toBeCloseTo(0, 6);
        for (const axis of ['x', 'y', 'z'] as const) {
          expect(box.max[axis] - box.min[axis], `${kind} ${axis}`).toBeCloseTo(1, 6);
        }
        expect(geometry.getAttribute('color')).toBeDefined();
      }
    }
  });

  it('paints only with palette swatches, the base or the place’s own table', () => {
    expect(PAINTS_USED.size).toBeGreaterThan(5);
    for (const name of PAINTS_USED) {
      expect(() => swatch(name)).not.toThrow();
      const table = name.includes('.') ? name.slice(0, name.indexOf('.')) : 'base';
      expect(['base', 'coast']).toContain(table);
    }
  });
});
