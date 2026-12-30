import type { NitroState } from '../../src/core/nitro';
import { describe, expect, it } from 'vitest';
import { startDay } from '../../src/core/days';
import {
  bestLine,
  daysText,
  distanceText,
  noticeTexts,
  playerRows,
  resultRows,
  shareText,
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
      besideTop: '',
      besideBottom: '',
      discount: '',
      countdown: null,
      speed: '200 km/h',
      distance: '12.3 km',
      progress: 0.5,
      // No nitro tanks on a state with no nitro (spec 033, spec 035).
      nitro: '',
      tanks: null,
      nitroFull: '',
      fullWord: '',
      marks: null,
    });
  });

  it('reads the tanks aloud and labels them full, in both languages (spec 035 FR-002, FR-005)', () => {
    const day = startDay(1, 60);
    const read = (nitro: NitroState, tick: number, language: 'en' | 'pt', own = true) =>
      scoreboardTexts({ tick, car, day, nitro }, language, own);
    const kept = (count: number): NitroState => ({
      count,
      start: null,
      end: null,
      lastTaken: null,
    });
    // Spec 039 FR-003: the close-pass marks join the text while fewer than 2 are kept.
    expect(read(kept(1), 100, 'en').nitro).toBe('Nitro 1 of 2, 0 of 5 close passes');
    expect(read(kept(1), 100, 'en').nitroFull).toBe('');
    expect(read(kept(2), 100, 'en')).toMatchObject({
      nitro: 'Nitro 2 of 2, full',
      nitroFull: 'FULL',
    });
    expect(read(kept(2), 100, 'pt')).toMatchObject({
      nitro: 'Nitro 2 de 2, cheio',
      nitroFull: 'CHEIO',
    });
    const running = { count: 0, start: 100, end: 280, lastTaken: null };
    expect(read(running, 136, 'en').nitro).toBe('Nitro 0 of 2, 2.4 s left, 0 of 5 close passes');
    expect(read(running, 136, 'pt').nitro).toBe('Nitro 0 de 2, faltam 2,4 s, 0 de 5 finos');
    const fullRunning = { count: 2, start: 100, end: 280, lastTaken: 9 };
    expect(read(fullRunning, 136, 'en').nitro).toBe('Nitro 2 of 2, full, 2.4 s left');
    expect(read(fullRunning, 136, 'pt').nitro).toBe('Nitro 2 de 2, cheio, faltam 2,4 s');
    // Watching another player: the tanks are the driver's own.
    expect(read(running, 136, 'en', false)).toMatchObject({ nitro: '', tanks: null });
  });

  it('says the target is met in place of the overtakes left while watching (spec 041 FR-003)', () => {
    const met = { ...startDay(1, 60), left: 0, met: true };
    expect(scoreboardTexts({ tick: 0, car, day: met }, 'pt', false)).toMatchObject({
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

  it('shows the viewer’s own best and new best (US3-5)', () => {
    expect(standingsTexts(entries, 3, best, true, 'pt')).toMatchObject({
      heading: 'Bia venceu!',
      best: 'Recorde: 6 dias · 20,0 km',
      newBest: 'Novo recorde!',
    });
    expect(standingsTexts(entries, 1, null, false, 'pt')).toMatchObject({
      best: '',
      newBest: '',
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
    const mark = winner === '' ? '' : place === 1 ? 'winner' : 'busted';
    return { place, number, nickname, days, distance, winner, mark, own };
  }

  it('marks a row busted by the police where the winner’s is marked (spec 026 FR-004)', () => {
    // Caio is busted in the middle of day 3: two days completed, behind a winner on day 6.
    const caught = {
      kind: 'busted',
      tick: 2 * DAY_TICKS + 500,
      distance: 9000,
      overtakes: 4,
      own: true,
    } as const;
    const withBust: Entry[] = [entries[0]!, entries[1]!, { n: 3, nick: 'Caio', end: caught }];
    expect(standingsTexts(withBust, 1, null, false, 'en')?.rows).toEqual([
      row(1, 2, 'Bia', '6 days', '20.0 km', 'Winner'),
      row(2, 3, 'Caio', '2 days', '12.5 km', 'Busted'),
      row(3, 1, 'Ana', '0 days', '1.0 km', '', true),
    ]);
    expect(standingsTexts(withBust, 1, null, false, 'pt')?.rows[1]).toMatchObject({
      winner: 'Preso',
      mark: 'busted',
    });
  });

  it('never marks a busted row the winner, unless that player was the last one racing', () => {
    const bust = (tick: number, distance: number) =>
      ({ kind: 'busted', tick, distance, overtakes: 0, own: true }) as const;
    // Two busts on one tick: Bia is first by distance, but no one won.
    const tie: Entry[] = [
      { n: 1, nick: 'Ana', end: bust(1004, 300) },
      { n: 2, nick: 'Bia', end: bust(1004, 400) },
    ];
    expect(standingsTexts(tie, 1, null, false, 'en')?.rows.map((r) => r.mark)).toEqual([
      'busted',
      'busted',
    ]);
    // Ana, busted 26 ticks after Bia, raced alone from Bia's bust: she won (spec 026 FR-004).
    const later: Entry[] = [
      { n: 1, nick: 'Ana', end: bust(1030, 300) },
      { n: 2, nick: 'Bia', end: bust(1004, 400) },
    ];
    const texts = standingsTexts(later, 2, null, false, 'en');
    expect(texts?.heading).toBe('Ana wins!');
    expect(texts?.rows.map((r) => [r.number, r.mark, r.winner])).toEqual([
      [1, 'winner', 'Winner'],
      [2, 'busted', 'Busted'],
    ]);
  });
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

  it('says a player busted by the police is out on the day of the bust (spec 026 FR-004)', () => {
    const caught = { kind: 'busted', tick: 1004, distance: 397, overtakes: 0, own: true } as const;
    const rows = playerRows(
      [entries[0]!, { n: 2, nick: 'Bia', end: caught }],
      cars,
      start,
      1,
      'en',
    );
    expect(rows[1]).toMatchObject({ nickname: 'Bia', text: 'Busted · day 1', racing: false });
    const pt = playerRows([entries[0]!, { n: 2, nick: 'Bia', end: caught }], cars, start, 1, 'pt');
    expect(pt[1]?.text).toBe('Preso · dia 1');
    expect(noticeTexts(caught, false, 'en')).toEqual({
      text: 'Busted on day 1',
      days: 'Days completed: 0',
      distance: 'Distance: 0.5 km',
      newBest: '',
    });
    expect(noticeTexts({ ...caught, tick: DAY_TICKS }, false, 'pt').text).toBe('Preso no dia 1');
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

describe('the race of the day', () => {
  // The km on screen are the result screen's (720 m each): 6 800 m reads "9.4 km" / "9,4 km".
  const best = { days: 1, distance: 6800, overtakes: 133 };
  const dec30 = { year: 2026, month: 12, day: 30 };

  it('shares the issue’s two texts character for character (spec 043 FR-007, SC-004)', () => {
    expect(shareText('en', dec30, best)).toBe(
      'Dawn Stint, race of the day (Dec 30): day 2, 9.4 km, 133 overtakes. Can you do better?',
    );
    expect(shareText('pt', dec30, best)).toBe(
      'Dawn Stint, corrida do dia (30/12): dia 2, 9,4 km, 133 ultrapassagens. Faz melhor?',
    );
  });

  it('says one overtake and writes 5 January as "Jan 5" and "05/01"', () => {
    const jan5 = { year: 2027, month: 1, day: 5 };
    const one = { days: 0, distance: 0, overtakes: 1 };
    expect(shareText('en', jan5, one)).toBe(
      'Dawn Stint, race of the day (Jan 5): day 1, 0.0 km, 1 overtake. Can you do better?',
    );
    expect(shareText('pt', jan5, one)).toBe(
      'Dawn Stint, corrida do dia (05/01): dia 1, 0,0 km, 1 ultrapassagem. Faz melhor?',
    );
  });

  it('shows the day’s best in the fourth row of the result (spec 043 FR-006)', () => {
    const rows = resultRows({ days: 0, distance: 3600, overtakes: 40 }, best, 'pt', best);
    expect(rows[3]).toEqual({ label: 'Recorde do dia', value: '1 dia · 9,4 km' });
    expect(resultRows(best, best, 'en')[3]?.label).toBe('Best');
  });
});
