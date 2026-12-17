import { describe, expect, it } from 'vitest';
import { startDay } from '../../src/core/days';
import {
  bestLine,
  daysText,
  distanceText,
  resultRows,
  scoreboardTexts,
  speedKmh,
} from '../../src/ui/format';

describe('the numbers on screen (spec 007 FR-003)', () => {
  it('reads the speed as 5 × m/s, rounded: 200 km/h at top speed', () => {
    expect(speedKmh(40)).toBe(200);
    expect(speedKmh(12.34)).toBe(62);
    expect(speedKmh(0)).toBe(0);
  });

  it('shows the distance / 720 m in km rounded down to a tenth, with the language decimal mark', () => {
    expect(distanceText(0, 'en')).toBe('0.0 km');
    expect(distanceText(719, 'en')).toBe('0.9 km');
    expect(distanceText(720, 'en')).toBe('1.0 km');
    expect(distanceText(7200, 'pt')).toBe('10,0 km');
    expect(distanceText(8885, 'pt')).toBe('12,3 km');
  });

  it('names the days in both languages', () => {
    expect([daysText(0, 'en'), daysText(1, 'en'), daysText(2, 'en')]).toEqual([
      '0 days',
      '1 day',
      '2 days',
    ]);
    expect([daysText(1, 'pt'), daysText(3, 'pt')]).toEqual(['1 dia', '3 dias']);
  });

  it('writes the title screen best result (FR-006)', () => {
    expect(bestLine({ days: 0, distance: 7272 }, 'en')).toBe('Best: 0 days · 10.1 km');
    expect(bestLine({ days: 1, distance: 7272 }, 'pt')).toBe('Recorde: 1 dia · 10,1 km');
  });
});

describe('scoreboardTexts', () => {
  const car = { speed: 40, distance: 8885 };

  it('shows the day, the overtakes left, the speed, the distance and the day passed', () => {
    const texts = scoreboardTexts({ tick: 5400, car, day: { ...startDay(2, 60), left: 16 } }, 'en');
    expect(texts).toEqual({
      day: 'Day 2',
      label: 'Overtakes left',
      text: '16',
      met: false,
      speed: '200 km/h',
      distance: '12.3 km',
      progress: 0.5,
    });
  });

  it('says the target is met in place of the overtakes left', () => {
    const met = { ...startDay(1, 60), left: 0, met: true };
    expect(scoreboardTexts({ tick: 0, car, day: met }, 'pt')).toMatchObject({
      day: 'Dia 1',
      label: '',
      text: 'Meta cumprida',
      distance: '12,3 km',
    });
  });
});

describe('resultRows (FR-005)', () => {
  it('lists the days completed, the distance, the overtakes and the best', () => {
    const rows = resultRows(
      { days: 2, distance: 1440, overtakes: 140 },
      { days: 2, distance: 1440 },
      'en',
    );
    expect(rows).toEqual([
      { label: 'Days completed', value: '2' },
      { label: 'Distance', value: '2.0 km' },
      { label: 'Overtakes', value: '140' },
      { label: 'Best', value: '2 days · 2.0 km' },
    ]);
  });
});
