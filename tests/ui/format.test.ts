import { describe, expect, it } from 'vitest';
import { startDay } from '../../src/core/days';
import {
  bestLine,
  daysText,
  distanceText,
  noticeTexts,
  playerRows,
  resultRows,
  scoreboardTexts,
  speedKmh,
  standingsTexts,
} from '../../src/ui/format';
import { DAY_TICKS } from '../../src/core/day-clock';
import type { Entry } from '../../src/net/standings';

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

describe('the standings (spec 014 FR-006)', () => {
  const out = (day: number, distance: number) =>
    ({ kind: 'out', tick: day * DAY_TICKS, distance, overtakes: 0, own: true }) as const;
  const entries: Entry[] = [
    { n: 1, nick: 'Ana', end: out(1, 720) },
    { n: 2, nick: 'Bia', end: { ...out(6, 14_400), kind: 'won' } },
    { n: 3, nick: 'Caio', end: out(6, 7200) },
  ];
  const best = { days: 6, distance: 14_400 };

  it('has the same rows for every viewer, the winner first (US3-3)', () => {
    const bia = standingsTexts(entries, 2, best, true, 'en');
    expect(bia?.heading).toBe('Bia wins!');
    expect(bia?.rows).toEqual([
      row(1, 2, 'Bia', '6 days', '20.0 km', 'Winner', true),
      row(2, 3, 'Caio', '5 days', '10.0 km'),
      row(3, 1, 'Ana', '0 days', '1.0 km'),
    ]);
    const ana = standingsTexts(entries, 1, null, false, 'en');
    expect(ana?.rows.map((r) => [r.place, r.number, r.days, r.distance, r.winner])).toEqual(
      bia?.rows.map((r) => [r.place, r.number, r.days, r.distance, r.winner]),
    );
    expect(ana?.rows.map((r) => r.own)).toEqual([false, false, true]);
  });

  it('shows the viewer’s own best, new best and trophy (US3-5)', () => {
    expect(standingsTexts(entries, 3, best, true, 'pt')).toMatchObject({
      heading: 'Bia venceu!',
      best: 'Recorde: 6 dias · 20,0 km',
      newBest: 'Novo recorde!',
      trophy: 'Troféu! 5 dias completos',
    });
    expect(standingsTexts(entries, 1, null, false, 'pt')).toMatchObject({
      best: '',
      newBest: '',
      trophy: '',
    });
  });

  it('is not there while a player still races', () => {
    expect(
      standingsTexts([...entries, { n: 4, nick: 'Davi', end: null }], 1, null, false, 'en'),
    ).toBeNull();
  });

  function row(
    place: number,
    number: number,
    nickname: string,
    days: string,
    distance: string,
    winner = '',
    own = false,
  ) {
    return { place, number, nickname, days, distance, winner, own };
  }
});

describe('the scoreboard of every player (spec 014 FR-004)', () => {
  const out = (day: number, distance: number) =>
    ({ kind: 'out', tick: day * DAY_TICKS, distance, overtakes: 0, own: true }) as const;
  const entries: Entry[] = [
    { n: 1, nick: 'Ana', end: null },
    { n: 2, nick: 'Bia', end: out(1, 5000) },
    { n: 3, nick: 'Caio', end: null },
    { n: 4, nick: 'Davi', end: out(2, 400) },
  ];
  const cars = new Map([
    [1, { distance: 9000, left: 7 }],
    [3, { distance: 9100, left: 0 }],
  ]);
  const start = { distance: 0, left: 60 };
  const shown = (language: 'en' | 'pt') =>
    playerRows(entries, cars, start, 1, language).map((r) => [
      r.place,
      r.nickname,
      r.text,
      r.racing,
      r.own,
    ]);

  it('has the racing players by distance, then the others with the day they went out (US2-1, US2-2)', () => {
    expect(shown('en')).toEqual([
      [1, 'Caio', '0', true, false],
      [2, 'Ana', '7', true, true],
      [3, 'Davi', 'Out · day 2', false, false],
      [4, 'Bia', 'Out · day 1', false, false],
    ]);
    expect(shown('pt')[3]?.[2]).toBe('Fora · dia 1');
  });

  it('shows the day’s target for a player not heard from yet', () => {
    const rows = playerRows(entries.slice(0, 1), new Map(), start, 2, 'en');
    expect(rows[0]).toMatchObject({ text: '60', distance: 0, own: false });
  });

  it('puts a message on the row of a player who took part, racing or out (spec 015 US3-3)', () => {
    const say = { id: 6, at: 0 } as const;
    const rows = (raced: boolean) =>
      playerRows(entries, cars, start, 1, 'pt', (n) => (n === 1 || n === 4 ? say : null), [
        { n: 1, raced: true },
        { n: 4, raced },
      ]).map((row) => [row.number, row.text, row.says]);
    expect(rows(true)).toEqual([
      [3, '0', ''],
      [1, '7', 'Foi por pouco!'],
      [4, 'Fora · dia 2', 'Foi por pouco!'],
      [2, 'Fora · dia 1', ''],
    ]);
    // Davi has left and a newcomer in the lobby has the number 4 now.
    expect(rows(false)[2]).toEqual([4, 'Fora · dia 2', '']);
  });

  it('tells the eliminated player their day, days and distance (US1-2)', () => {
    expect(noticeTexts(out(2, 7200), true, 'en')).toEqual({
      text: 'Out on day 2',
      days: 'Days completed: 1',
      distance: 'Distance: 10.0 km',
      newBest: 'New best!',
    });
    expect(noticeTexts(out(1, 7200), false, 'pt')).toEqual({
      text: 'Eliminado no dia 1',
      days: 'Dias completos: 0',
      distance: 'Distância: 10,0 km',
      newBest: '',
    });
  });
});
