/**
 * Spec 039 FR-003, FR-006, plan D7, D8: the five close-pass marks beside the tanks (lit, the pop, the
 * fifth's emptying, "FULL" once it ends, Reduce effects), the tank's fill from a close pass's nitro
 * and the accessible text in both languages.
 */
import { describe, expect, it } from 'vitest';
import { createClose, type CloseState } from '../../src/core/close-passes';
import type { NitroState } from '../../src/core/nitro';
import { nitroAria, scoreboardTexts } from '../../src/ui/format';
import {
  MARK_EMPTY_TICKS,
  MARK_POP_TICKS,
  REWARD_FILL_TICKS,
  closeFillTick,
  closeMarksView,
  createCloseMarksView,
  createTanksView,
  tanksView,
} from '../../src/ui/nitro-tanks';
import { startDay } from '../../src/core/days';

const kept = (count: number, start: number | null = null): NitroState => ({
  count,
  start,
  end: start === null ? null : start + 180,
  lastTaken: null,
});

/** Marks after a close pass on tick 100 that lit mark `lit` (0 with the tanks full). */
const after = (lit: number, marks: number): CloseState => ({
  ...createClose(),
  marks,
  passes: 1,
  nitros: lit === 5 ? 1 : 0,
  last: { tick: 100, vehicleId: 3, side: 'left', lit },
});

const view = (close: CloseState | null, nitro: NitroState, tick: number, reduced = false) => ({
  ...closeMarksView(createCloseMarksView(), close, nitro, tick, reduced),
});

describe('the marks (FR-003)', () => {
  it('show the marks lit, with none popping before any close pass', () => {
    expect(view(createClose(3), kept(1), 50)).toMatchObject({
      lit: 3,
      pop: -1,
      emptying: 0,
      full: false,
      shown: true,
    });
  });

  it('pop the newest mark for 12 race ticks', () => {
    const close = after(2, 2);
    expect(view(close, kept(1), 100)).toMatchObject({ lit: 2, pop: 1 });
    expect(view(close, kept(1), 100 + MARK_POP_TICKS - 1).pop).toBe(1);
    expect(view(close, kept(1), 100 + MARK_POP_TICKS).pop).toBe(-1);
  });

  it('on the fifth: all five lit for the pop, then emptying over the next 12, then dark', () => {
    const close = after(5, 0);
    expect(view(close, kept(2), 100)).toMatchObject({ lit: 5, pop: 4, emptying: 0, full: false });
    const half = view(close, kept(2), 100 + MARK_POP_TICKS + MARK_EMPTY_TICKS / 2 - 1);
    expect(half.lit).toBe(5);
    expect(half.emptying).toBeCloseTo(0.5, 9);
    expect(half.full).toBe(false);
    // With 2 kept now, "FULL" takes the slot once the emptying ends.
    const end = view(close, kept(2), 100 + MARK_POP_TICKS + MARK_EMPTY_TICKS);
    expect(end).toMatchObject({ lit: 0, emptying: 0, full: true, shown: false });
    expect(view(close, kept(1), 100 + MARK_POP_TICKS + MARK_EMPTY_TICKS)).toMatchObject({
      lit: 0,
      full: false,
      shown: true,
    });
  });

  it('with Reduce effects: no pop and no fade, the fifth’s five dark at once after 12 ticks', () => {
    expect(view(after(2, 2), kept(1), 100, true).pop).toBe(-1);
    const close = after(5, 0);
    expect(view(close, kept(2), 100 + MARK_POP_TICKS - 1, true)).toMatchObject({
      lit: 5,
      pop: -1,
      emptying: 0,
    });
    expect(view(close, kept(2), 100 + MARK_POP_TICKS, true)).toMatchObject({ lit: 0, full: true });
  });

  it('with 2 kept, "FULL" stands and the marks lit stay hidden behind it', () => {
    expect(view(after(0, 3), kept(2), 100)).toMatchObject({
      lit: 3,
      pop: -1,
      full: true,
      shown: false,
    });
  });
});

describe('the fill of a close pass’s nitro (FR-003)', () => {
  const seed = 9;
  it('fills the newest tank over 30 race ticks from the fifth close pass', () => {
    const close = after(5, 0);
    expect(closeFillTick(seed, close, kept(1), 100, 5000)).toBe(100);
    expect(closeFillTick(seed, close, kept(1), 100 + REWARD_FILL_TICKS, 5000)).toBeNull();
    const tanks = tanksView(createTanksView(), kept(1), 115, null, false, 100);
    expect(tanks.fills[0]).toBeCloseTo(16 / REWARD_FILL_TICKS, 9);
    // With Reduce effects the tank is full at once.
    expect(tanksView(createTanksView(), kept(1), 100, null, true, 100).fills[0]).toBe(1);
  });

  it('gives no fill for a mark short of the fifth, or once a nitro was pressed after it', () => {
    expect(closeFillTick(seed, after(3, 3), kept(1), 105, 5000)).toBeNull();
    expect(closeFillTick(seed, after(5, 0), kept(0, 102), 105, 5000)).toBeNull();
  });

  it('shows the fill in the scoreboard texts', () => {
    const texts = scoreboardTexts(
      {
        seed,
        tick: 115,
        car: { speed: 40, distance: 5000 },
        day: startDay(1, 60),
        nitro: kept(1),
        close: after(5, 0),
      },
      'en',
    );
    expect(texts.tanks!.fills[0]).toBeCloseTo(16 / REWARD_FILL_TICKS, 9);
    expect(texts.marks).toMatchObject({ lit: 5 });
    expect(texts.fullWord).toBe('FULL');
    expect(texts.nitroFull).toBe('');
  });
});

describe('the accessible text (plan D8)', () => {
  it('adds the marks while fewer than 2 are kept, in both languages', () => {
    const one = tanksView(createTanksView(), kept(1), 0, null, false);
    expect(nitroAria(one, 'en', 3)).toBe('Nitro 1 of 2, 3 of 5 close passes');
    expect(nitroAria(one, 'pt', 3)).toBe('Nitro 1 de 2, 3 de 5 finos');
    const two = tanksView(createTanksView(), kept(2), 0, null, false);
    expect(nitroAria(two, 'en', 3)).toBe('Nitro 2 of 2, full');
  });

  it('shows no marks while watching another player', () => {
    const texts = scoreboardTexts(
      {
        tick: 0,
        car: { speed: 0, distance: 0 },
        day: startDay(1, 60),
        nitro: kept(1),
        close: createClose(2),
      },
      'en',
      false,
    );
    expect(texts.marks).toBeNull();
  });
});
