import { describe, expect, it } from 'vitest';
import { lobbySideBySide, lobbySideHeights } from '../../src/ui/lobby-layout';

/** The phone held sideways under the browser's bars (issue #212's two comments of 2026-12-31). */
const SIDEWAYS: [number, number][] = [
  [844, 340],
  [740, 360],
  [667, 331],
  [844, 390],
  [800, 360],
  [640, 280],
  [800, 280],
  [740, 280],
];
const UNCHANGED: [number, number][] = [
  [1280, 720],
  [390, 664],
  [393, 659],
  [360, 640],
  [412, 732],
  [390, 844],
];

describe('the lobby on a phone held sideways (issue #212, the owner’s point of 2026-12-31)', () => {
  it('takes two columns sideways, one column upright and on a computer', () => {
    for (const [w, h] of SIDEWAYS) expect(lobbySideBySide(w, h), `${w}x${h}`).toBe(true);
    for (const [w, h] of UNCHANGED) expect(lobbySideBySide(w, h), `${w}x${h}`).toBe(false);
  });

  it.each(SIDEWAYS)(
    'at %i × %i, Start, the line on two lines and Leave in view with 1 to 4 players',
    (_w, height) => {
      for (let players = 1; players <= 4; players++) {
        for (const host of [true, false]) {
          for (const lineLines of [0, 1, 2]) {
            const sizes = lobbySideHeights({ height, players, host, lineLines });
            const label = `${players} players, host ${host}, ${lineLines} lines`;
            expect(sizes.players, label).toBeLessThanOrEqual(sizes.available);
            expect(sizes.room, label).toBeLessThanOrEqual(sizes.available);
          }
        }
      }
    },
  );

  it('with 8 players only the list would grow past the column, so only it scrolls', () => {
    const sizes = lobbySideHeights({ height: 340, players: 8, host: true, lineLines: 2 });
    expect(sizes.players).toBeGreaterThan(sizes.available);
    expect(sizes.room).toBeLessThanOrEqual(sizes.available);
  });
});
