/** "Thread the needle" (spec 052 FR-007, SC-003): a chain of 6 close passes, read from the states. */
import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS, trackRace, trackTick } from '../../src/core/achievements';
import { NEEDLE_NEEDED } from '../../src/core/close-chain';
import { createRace, type RaceState } from '../../src/core/race';
import { ACHIEVEMENT_TEXT } from '../../src/ui/text';

const race = createRace(3);

/** The race at `tick` with a chain of `length` (its last link on `tick`) or `ended`. */
function at(tick: number, length: number, ended: number | null = null): RaceState {
  const close = race.close!;
  return {
    ...race,
    tick,
    close: {
      ...close,
      passes: Math.max(length, ended ?? 0),
      last: length > 0 ? { tick, vehicleId: 9, side: 'left', lit: 1 } : close.last,
      chain: length > 0 ? { length, last: tick } : { length: 0, last: null },
      ended: ended === null ? null : { length: ended, tick, by: 'time' },
    },
  };
}

const earned = (before: RaceState, after: RaceState) =>
  trackTick(trackRace(before), before, after).earned;

describe('Thread the needle', () => {
  it('is the last of the list, named in both languages', () => {
    expect(ACHIEVEMENTS[ACHIEVEMENTS.length - 1]).toBe('threadTheNeedle');
    expect(ACHIEVEMENT_TEXT.en.threadTheNeedle).toEqual({
      name: 'Thread the needle',
      condition: 'Make 6 close passes in a row',
    });
    expect(ACHIEVEMENT_TEXT.pt.threadTheNeedle).toEqual({
      name: 'Buraco da agulha',
      condition: 'Tire 6 finos seguidos',
    });
    expect(NEEDLE_NEEDED).toBe(6);
  });

  it('is earned on the tick a chain reaches 6, also from 5 to 7 on one tick', () => {
    expect(earned(at(500, 5), at(600, 6))).toContain('threadTheNeedle');
    expect(earned(at(500, 5), at(600, 7))).toContain('threadTheNeedle');
    expect(earned(at(500, 4), at(600, 5))).not.toContain('threadTheNeedle');
    expect(earned(at(500, 6), at(600, 7))).not.toContain('threadTheNeedle');
  });

  it('is earned when the 6th link and a crash come on the same tick (the links first)', () => {
    const before = at(500, 5);
    const close = before.close!;
    const crashed = (length: number): RaceState => ({
      ...before,
      tick: 600,
      close: {
        ...close,
        passes: length,
        last: { tick: 600, vehicleId: 9, side: 'right', lit: 1 },
        chain: { length: 0, last: null },
        ended: { length, tick: 600, by: 'crash' },
      },
    });
    expect(earned(before, crashed(6))).toContain('threadTheNeedle');
    // A crash with no link on the tick ends a chain of 5 and earns nothing.
    const plain: RaceState = {
      ...before,
      tick: 600,
      close: {
        ...close,
        chain: { length: 0, last: null },
        ended: { length: 5, tick: 600, by: 'crash' },
      },
    };
    expect(earned(before, plain)).not.toContain('threadTheNeedle');
  });

  it('is not earned when a chain of 5 ends', () => {
    expect(earned(at(500, 5), at(741, 0, 5))).not.toContain('threadTheNeedle');
  });

  it('is never earned where there is no close state (the title drive)', () => {
    const drive = createRace(3, { traffic: false, target: false });
    expect(drive.close).toBeNull();
  });
});
