import { describe, expect, it } from 'vitest';
import { CELL_HEIGHT, repaintRows } from '../../src/render/repaint';

const GREEN = { cell: [7, 1], kit: [0x60ca8b, 0x198268], mainRow: 204, color: 0xb8618a } as const;
const rows = repaintRows(GREEN);

/** Relative luminance, in linear light. */
function light(rgb: readonly number[]): number {
  const [r, g, b] = rgb.map((value) => {
    const c = value / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

describe('a paint of the kit in another colour (spec 022 FR-005, plan D5)', () => {
  it('has the new colour itself on the row most of the paint uses', () => {
    expect(rows).toHaveLength(CELL_HEIGHT);
    expect(rows[GREEN.mainRow - CELL_HEIGHT]).toEqual([0xb8, 0x61, 0x8a]);
  });

  it('keeps the kit’s light and dark surfaces as far apart as they are', () => {
    const lights = rows.map(light);
    for (let i = 1; i < lights.length; i++)
      expect(lights[i]!).toBeLessThanOrEqual(lights[i - 1]! + 0.002);
    const kit = light([0x60, 0xca, 0x8b]) / light([0x19, 0x82, 0x68]);
    expect(lights[0]! / lights.at(-1)! / kit).toBeCloseTo(1, 1);
  });
});
