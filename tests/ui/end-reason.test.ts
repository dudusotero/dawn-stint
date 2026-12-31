/**
 * Spec 050 SC-002 and SC-003 (FR-003, FR-005): the reason and the tip of an ended race, in both
 * languages, the first that applies in the order pursuit, trap, crashes, nitro, close; the last
 * day's crash count; "New best!" only with a best to beat.
 */
import { describe, expect, it } from 'vitest';
import { createRace, type RaceState } from '../../src/core/race';
import {
  CRASH_TIP_COUNT,
  NO_CRASHES,
  countCrashes,
  endReason,
  endTip,
  newBestFlag,
  reasonText,
  tipText,
  wrapLines,
  type CrashDay,
} from '../../src/ui/end-reason';

const base = createRace(1);

interface Ending {
  reason: 'sunrise' | 'busted' | 'stopped';
  officer?: boolean;
  left?: number;
  day?: number;
  nitro?: number;
  passes?: number;
}

/** An ended race with the given end, nitros kept and close passes. */
function ended(e: Ending): RaceState {
  return {
    ...base,
    day: { ...base.day!, number: e.day ?? 1, left: e.left ?? 10 },
    result: { days: (e.day ?? 1) - 1, distance: 500, overtakes: 3, endTick: 900, reason: e.reason },
    police: { ...base.police, officerHit: e.officer ? 2 : null },
    nitro: { ...base.nitro!, count: e.nitro ?? 0 },
    close: { ...base.close!, passes: e.passes ?? 1 },
  };
}

const crashes = (count: number, day = 1): CrashDay => ({ day, count });

describe('the reason (FR-003)', () => {
  it('says why in both languages', () => {
    const pursuit = endReason(ended({ reason: 'busted' }))!;
    const officer = endReason(ended({ reason: 'busted', officer: true }))!;
    const twelve = endReason(ended({ reason: 'sunrise', left: 12, day: 2 }))!;
    const one = endReason(ended({ reason: 'sunrise', left: 1, day: 1 }))!;
    expect(reasonText(pursuit, 'en')).toBe('You crashed with the police behind you');
    expect(reasonText(pursuit, 'pt')).toBe('Você bateu com a polícia atrás');
    expect(reasonText(officer, 'en')).toBe('You ran into the officer at the speed trap');
    expect(reasonText(officer, 'pt')).toBe('Você atropelou o policial do radar');
    expect(reasonText(twelve, 'en')).toBe('12 overtakes were missing on day 2');
    expect(reasonText(twelve, 'pt')).toBe('Faltaram 12 ultrapassagens no dia 2');
    expect(reasonText(one, 'en')).toBe('1 overtake was missing on day 1');
    expect(reasonText(one, 'pt')).toBe('Faltou 1 ultrapassagem no dia 1');
  });

  it('has none for a race on or stopped', () => {
    expect(endReason(base)).toBeNull();
    expect(endReason(ended({ reason: 'stopped' }))).toBeNull();
    expect(endTip(ended({ reason: 'stopped', nitro: 1 }), NO_CRASHES)).toBeNull();
  });
});

describe('the tip (FR-003)', () => {
  const texts = {
    pursuit: [
      'Hitting a police car starts a pursuit. Slow down and go 15 s without a crash, and it gives up.',
      'Bater em uma viatura começa a perseguição. Vá mais devagar e fique 15 s sem bater: ela desiste.',
    ],
    trap: [
      'Officers stand on the right shoulder: pass them on the road.',
      'O policial fica no acostamento da direita: passe pela pista.',
    ],
    crashes: [
      'Each crash slows you down for 3 s. Brake a little before changing lanes.',
      'Cada batida deixa o carro lento por 3 s. Freie um pouco antes de trocar de faixa.',
    ],
    nitro: [
      'You finished with a full nitro. Use it on a clear road.',
      'Você terminou com nitro cheio. Use com a pista livre.',
    ],
    close: ['Passing close fills the nitro.', 'Passar raspando enche o nitro.'],
  } as const;

  it('gives each tip alone, with its exact texts', () => {
    const alone = {
      pursuit: endTip(ended({ reason: 'busted' }), NO_CRASHES),
      trap: endTip(ended({ reason: 'busted', officer: true }), NO_CRASHES),
      crashes: endTip(ended({ reason: 'sunrise' }), crashes(CRASH_TIP_COUNT)),
      nitro: endTip(ended({ reason: 'sunrise', nitro: 1 }), NO_CRASHES),
      close: endTip(ended({ reason: 'sunrise', passes: 0 }), NO_CRASHES),
    };
    for (const [id, got] of Object.entries(alone)) {
      expect(got).toBe(id);
      const [en, pt] = texts[id as keyof typeof texts];
      expect(tipText(got!, 'en')).toBe(en);
      expect(tipText(got!, 'pt')).toBe(pt);
    }
    expect(endTip(ended({ reason: 'sunrise' }), NO_CRASHES)).toBeNull();
    expect(endTip(ended({ reason: 'sunrise' }), crashes(5))).toBeNull();
  });

  it('gives the first that applies', () => {
    expect(endTip(ended({ reason: 'busted' }), crashes(6))).toBe('pursuit');
    expect(endTip(ended({ reason: 'sunrise', nitro: 1 }), crashes(6))).toBe('crashes');
    expect(endTip(ended({ reason: 'sunrise', nitro: 1, passes: 0 }), NO_CRASHES)).toBe('nitro');
    expect(endTip(ended({ reason: 'sunrise', passes: 0 }), crashes(6))).toBe('crashes');
  });

  it('counts crashes of the last day only', () => {
    expect(endTip(ended({ reason: 'sunrise', day: 2 }), crashes(8, 1))).toBeNull();
    expect(endTip(ended({ reason: 'sunrise', day: 2 }), crashes(6, 2))).toBe('crashes');
  });
});

describe('the last day crash count', () => {
  const crashAt = (tick: number) => ({
    controlUntil: tick + 30,
    protectedUntil: tick + 60,
    last: {
      tick,
      speedBefore: 40,
      speedAfter: 12,
      vehicleId: 1,
      controlUntil: tick + 30,
      protectedUntil: tick + 60,
    },
  });
  const at = (tick: number, crashTick: number | null, day = 1) => ({
    tick,
    day: { ...base.day!, number: day },
    crash: crashTick === null ? base.crash : crashAt(crashTick),
  });

  it('adds a crash on its tick only, so contacts in the protection add nothing', () => {
    let count = NO_CRASHES;
    count = countCrashes(count, at(99, null), at(100, 100));
    expect(count.count).toBe(1);
    // The ticks after it keep the same record (a contact in the protection starts no crash).
    count = countCrashes(count, at(100, 100), at(101, 100));
    count = countCrashes(count, at(140, 100), at(141, 100));
    expect(count.count).toBe(1);
    count = countCrashes(count, at(199, 100), at(200, 200));
    expect(count.count).toBe(2);
  });

  it('starts again on a new day', () => {
    let count: CrashDay = { day: 1, count: 7 };
    count = countCrashes(count, at(10799, null), at(10800, null, 2));
    expect(count).toEqual({ day: 2, count: 0 });
  });
});

describe('a best to beat (FR-005)', () => {
  const r = (days: number, distance: number) => ({ days, distance });
  it('says "New best!" only over a best', () => {
    expect(newBestFlag(null, r(0, 300))).toBe(false);
    expect(newBestFlag(r(0, 300), r(0, 400))).toBe(true);
    expect(newBestFlag(r(0, 300), r(0, 300))).toBe(false);
    expect(newBestFlag(r(1, 300), r(0, 9000))).toBe(false);
  });
});

describe('the wrap estimate', () => {
  it('counts greedy lines', () => {
    expect(wrapLines('', 100, 16)).toBe(0);
    expect(wrapLines('one two', 1000, 16)).toBe(1);
    // 0.55 × 10 px a character: 10 characters a line.
    expect(wrapLines('aaaa bbbb cccc', 55, 10)).toBe(2);
  });
});
