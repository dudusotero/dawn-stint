import { describe, expect, it } from 'vitest';
import {
  MARKER_HEIGHT,
  MARKER_TALL,
  layoutMarkers,
  type Box,
  type MarkerItem,
} from '../../src/net/markers';
import {
  MAX_ROWS_PX,
  quickButtonLayout,
  rowsLayout,
  watchLayout,
} from '../../src/ui/online-layout';
import { brakeRect, plainArea } from '../../src/ui/touch-layout';

// The scoreboard as drawn, racing and watching (spec 015 research R10): left, top, 172 × 114.
const SCREENS = [
  { width: 1280, height: 720, horizonY: 126, side: null, race: [12, 594], watch: [12, 594] },
  { width: 390, height: 844, horizonY: 148, side: 'left', race: [134, 604], watch: [128, 604] },
  { width: 390, height: 844, horizonY: 148, side: 'right', race: [134, 604], watch: [128, 604] },
  { width: 844, height: 390, horizonY: 68, side: 'left', race: [660, 264], watch: [12, 264] },
  { width: 844, height: 390, horizonY: 68, side: 'right', race: [12, 264], watch: [12, 264] },
] as const;
const SWEEPS: Record<number, Box> = {
  1280: { x: 498, y: 368, width: 333, height: 169 },
  390: { x: 53, y: 430, width: 334, height: 168 },
  844: { x: 345, y: 200, width: 181, height: 91 },
};

const overlap = (a: Box, b: Box): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

describe('markers with messages (spec 015 FR-006, research R10)', () => {
  it.each(SCREENS)(
    'all fit beside 8 rows at $width × $height, brake $side',
    ({ width, height, horizonY, side, race, watch }) => {
      const rows = rowsLayout({ width, height }, horizonY, MAX_ROWS_PX, 8);
      const area = plainArea(width, height, horizonY, side ?? 'left');
      for (const watching of [false, true]) {
        const [x, y] = watching ? watch : race;
        const board = { x, y, width: 172, height: 114 };
        const bar = watchLayout(
          { width, height },
          { left: x, top: y, right: x + 172, bottom: y + 114 },
        );
        const avoid: Box[] = [rows, board];
        if (watching) avoid.push(...Object.values(bar));
        else if (side) avoid.push(brakeRect(area));
        if (side) avoid.push(quickButtonLayout(area, [...avoid, SWEEPS[width]!]));
        const count = watching ? 6 : 7;
        for (let ahead = 0; ahead <= count; ahead++) {
          const items = Array.from({ length: count }, (_, i): MarkerItem => ({
            side: i < ahead ? 'ahead' : 'behind',
            tall: true,
          }));
          const boxes = layoutMarkers(items, { width, height, horizonY, margin: 12, avoid });
          boxes.forEach((box, i) => {
            expect(box?.height, `${ahead} ahead, marker ${i}`).toBe(MARKER_TALL);
            expect(box!.y).toBeGreaterThan(horizonY);
            expect(box!.y + box!.height).toBeLessThanOrEqual(height);
            expect(box!.x).toBeGreaterThanOrEqual(0);
            expect(box!.x + box!.width).toBeLessThanOrEqual(width);
            for (const other of [...boxes.slice(i + 1), ...avoid])
              expect(overlap(box!, other!)).toBe(false);
          });
        }
      }
    },
  );

  it('one without room for its message keeps its place without it', () => {
    const area = { width: 200, height: 100, horizonY: 46, margin: 12, avoid: [] };
    const [box] = layoutMarkers([{ side: 'ahead', tall: true }], area);
    expect(box?.height).toBe(MARKER_HEIGHT);
  });
});
