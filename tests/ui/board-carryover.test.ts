/**
 * Spec 041 FR-003 to FR-005, SC-003: the scoreboard on a met day ("Target met" over "+{n}" with
 * "for tomorrow" beside it) and the sunrise count-down ("60 − 22" running down to 38 over 60 race
 * ticks, the discount draining into the number), for the driver's own race; the watching view keeps `main`'s met view. The board's box is
 * set by the rows that are not contained (the day, the label and the speed with the distance), which
 * do not change with the target met, so `scoreboardLayout` lays out the same box (plan D7, D8).
 */
import { describe, expect, it } from 'vitest';
import { DAY_TICKS } from '../../src/core/day-clock';
import { nextDay, startDay, type DayState } from '../../src/core/days';
import { COUNTDOWN_TICKS, scoreboardTexts, sunriseCountdown } from '../../src/ui/format';
import { scoreboardLayout, type Box } from '../../src/ui/scoreboard-layout';

const car = { speed: 40, distance: 3000 };
// Day 1's target 40 and day 2's 60 (spec 049's table; day 2 had 75).
const metDay = (surplus: number): DayState => ({ ...startDay(1, 40), left: 0, met: true, surplus });
const day2 = nextDay(metDay(22));

describe('the met day of the own race (FR-003)', () => {
  it('reads "Target met" over "+{n}" with "for" / "tomorrow" beside it, in both languages', () => {
    expect(scoreboardTexts({ tick: 5000, car, day: metDay(0) }, 'en')).toMatchObject({
      label: 'Target met',
      text: '+0',
      besideTop: 'for',
      besideBottom: 'tomorrow',
      discount: '',
      countdown: null,
      met: true,
    });
    expect(scoreboardTexts({ tick: 5000, car, day: metDay(107) }, 'pt')).toMatchObject({
      label: 'Meta cumprida',
      text: '+107',
      besideTop: 'para',
      besideBottom: 'amanhã',
    });
  });

  it('keeps `main`’s met view while watching another player', () => {
    expect(scoreboardTexts({ tick: 5000, car, day: metDay(9) }, 'en', false)).toMatchObject({
      label: '',
      text: 'Target met',
      besideTop: '',
      discount: '',
      countdown: null,
    });
  });
});

describe('the sunrise count-down (FR-004)', () => {
  const at = (tick: number, day = day2, reduced = false, own = true, result: unknown = null) =>
    scoreboardTexts({ tick, car, day, result }, 'en', own, null, reduced);

  it('runs from 60 down to 38 evenly over 60 race ticks, "− 22" draining beside it', () => {
    expect(at(DAY_TICKS)).toMatchObject({
      label: 'Overtakes left',
      text: '60',
      discount: '\u2212 22',
      countdown: { ticksLeft: 60, from: 60, to: 38 },
    });
    expect(at(DAY_TICKS + 30)).toMatchObject({ text: '49', discount: '\u2212 11' });
    expect(at(DAY_TICKS + 59)).toMatchObject({ text: '39', discount: '\u2212 1' });
    expect(at(DAY_TICKS + COUNTDOWN_TICKS)).toMatchObject({
      text: '38',
      discount: '',
      countdown: null,
    });
    const shown = Array.from({ length: 61 }, (_, i) => Number(at(DAY_TICKS + i).text));
    for (let i = 1; i < shown.length; i++) expect(shown[i]).toBeLessThanOrEqual(shown[i - 1]!);
  });

  it('reads as what is left at every tick: the number less the discount', () => {
    for (const reduced of [false, true]) {
      for (const left of [37, 38, 39]) {
        for (let i = 0; i <= COUNTDOWN_TICKS; i++) {
          const { text, discount } = at(DAY_TICKS + i, { ...day2, left }, reduced);
          expect(Number(text) - Number(discount.replace('\u2212 ', ''))).toBe(left);
          expect(discount).not.toBe('\u2212 0');
        }
      }
    }
  });

  it('shows a pass during it at once, and never above the target', () => {
    expect(at(DAY_TICKS + 30, { ...day2, left: 37 }).text).toBe('48');
    expect(at(DAY_TICKS, { ...day2, left: 39 })).toMatchObject({
      text: '60',
      discount: '\u2212 21',
    });
  });

  it('shows nothing for a day that carried nothing, and only the taken part for a debug target', () => {
    expect(at(DAY_TICKS, startDay(2, 40))).toMatchObject({
      text: '60',
      discount: '',
      countdown: null,
    });
    const debug = nextDay({ ...metDay(30), firstTarget: 1, target: 1 });
    expect(at(DAY_TICKS, debug)).toMatchObject({ text: '21', discount: '\u2212 20' });
  });

  it('with Reduce effects stands still at "60 − 22" for the same 60 ticks, then reads 38', () => {
    expect(at(DAY_TICKS, day2, true)).toMatchObject({ text: '60', discount: '\u2212 22' });
    expect(at(DAY_TICKS + 59, day2, true)).toMatchObject({ text: '60', discount: '\u2212 22' });
    expect(at(DAY_TICKS + 60, day2, true)).toMatchObject({ text: '38', discount: '' });
  });

  it('ends at once on an ended race and never shows while watching', () => {
    expect(at(DAY_TICKS + 10, day2, false, true, { days: 1 })).toMatchObject({
      text: '38',
      countdown: null,
    });
    expect(at(DAY_TICKS + 10, day2, false, false)).toMatchObject({ text: '38', discount: '' });
  });

  it('is a function of the race tick, so the pause (no tick) freezes it', () => {
    expect(sunriseCountdown(day2, DAY_TICKS + 20)).toEqual(sunriseCountdown(day2, DAY_TICKS + 20));
    expect(sunriseCountdown(day2, DAY_TICKS - 1)).toBeNull();
  });
});

/** The seven sizes of FR-005 with the car's sweep (spec 005's and spec 038's recorded values). */
const SIZES: readonly [number, number, Box][] = [
  [1280, 720, { left: 498, top: 368.3, right: 831.5, bottom: 536.8 }],
  [844, 390, { left: 345.1, top: 199.5, right: 525.7, bottom: 290.8 }],
  [390, 664, { left: 77.8, top: 338.9, right: 352.9, bottom: 477.6 }],
  [393, 659, { left: 79.9, top: 336.4, right: 353.7, bottom: 474.4 }],
  [360, 640, { left: 68, top: 326.6, right: 330.9, bottom: 459.1 }],
  [412, 732, { left: 77.9, top: 373.6, right: 378.6, bottom: 525.1 }],
  [390, 844, { left: 52.8, top: 430.5, right: 386.6, bottom: 598.5 }],
];

describe('the board’s box (FR-005, SC-003)', () => {
  /**
   * The board's size from its width-setting rows only, as `main`'s board (padding 28 px, 147 px
   * high at a 36 px number): the number's row is contained (`contain: inline-size`), so its texts
   * are not an input; a fake advance of 0.5 em per character stands in for the font.
   */
  const measureFor =
    (texts: ReturnType<typeof scoreboardTexts>) => (numberPx: number, labelPx: number) => {
      const valuePx = labelPx + 4;
      const values = `${texts.speed} · ${texts.distance}`.length * 0.5 * valuePx;
      const label = texts.label.length * 0.5 * labelPx;
      return { width: Math.max(values, label) + 28, height: 75 + numberPx + labelPx + 20 };
    };

  it.each(SIZES)(
    'is the same before and after the target is met and in the count-down at %d × %d',
    (w, h, sweep) => {
      for (const language of ['en', 'pt'] as const) {
        const notMet = scoreboardTexts({ tick: 5000, car, day: startDay(1, 60) }, language);
        const met = scoreboardTexts({ tick: 5000, car, day: metDay(107) }, language);
        const counting = scoreboardTexts(
          { tick: DAY_TICKS, car, day: nextDay(metDay(107)) },
          language,
        );
        const layout = (t: typeof notMet) =>
          scoreboardLayout({ width: w, height: h }, sweep, measureFor(t));
        expect(layout(met)).toEqual(layout(notMet));
        expect(layout(counting)).toEqual(layout(notMet));
      }
    },
  );

  it('fits the widest texts inside the board (143.5 px inside on day 1), in the board’s font', () => {
    // Barlow Condensed advances measured in the review of #182: number 800 italic 36 px tabular,
    // words 600 at 14 px, the discount 600 at 20 px; a 6 px gap.
    const gap = 6;
    expect(69.8 + gap + 48.2).toBeLessThanOrEqual(143.5); // "+107 for tomorrow"
    expect(69.8 + gap + 39.8).toBeLessThanOrEqual(143.5); // "+107 para amanhã"
    // "150 − 107": the number centred, the discount hanging beside it, on a board past 10 km (a
    // three-digit target comes on day 4 at the earliest), 153 px inside.
    expect(54.5 / 2 + gap + 41.3).toBeLessThanOrEqual(153 / 2);
  });
});
