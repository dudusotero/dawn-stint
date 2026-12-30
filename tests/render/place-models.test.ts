/**
 * Spec 042 FR-003, FR-006, SC-003: the places' models are built in code from their manifest keys,
 * fitted to the unit box, and every colour they carry is a palette swatch of the base or of their
 * place's table.
 */
import { describe, expect, it } from 'vitest';
import { swatch } from '../../src/assets/palette';
import { ASSETS } from '../../src/assets/manifest';
import { PLACE_KINDS } from '../../src/core/place-scenery';
import { PAINTS_USED, PAINT_ATTRIBUTE } from '../../src/render/place-models/parts';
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
      expect(['base', 'coast', 'desert', 'city']).toContain(table);
    }
    for (const table of ['coast', 'desert', 'city']) {
      expect(
        [...PAINTS_USED].some((name) => name.startsWith(`${table}.`)),
        table,
      ).toBe(true);
    }
  });

  it('marks the city blocks’ walls and the houses’ lit windows, and nothing else (spec 042)', () => {
    const marked = (kind: (typeof PLACE_KINDS)[number], index: 0 | 1): boolean =>
      buildPlaceModel(kind).some((geometry) => {
        const paint = geometry.getAttribute(PAINT_ATTRIBUTE);
        for (let i = 0; i < paint.count; i++) if (paint.getComponent(i, index) > 0) return true;
        return false;
      });
    for (const kind of ['shop', 'flats'] as const) expect(marked(kind, 0), kind).toBe(true);
    for (const kind of ['shop', 'flats', 'office', 'adobe', 'beachHouse', 'streetLamp'] as const) {
      expect(marked(kind, 1), kind).toBe(true);
    }
    for (const kind of ['palm', 'saguaro', 'redRock', 'cityTree', 'hedge'] as const) {
      expect(marked(kind, 0) || marked(kind, 1), kind).toBe(false);
    }
  });
});
