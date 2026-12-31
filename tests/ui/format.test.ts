import type { NitroState } from '../../src/core/nitro';
import { describe, expect, it } from 'vitest';
import { startDay } from '../../src/core/days';
import {
  bestLine,
  daysText,
  distanceText,
  missingLineText,
  NOTICE_MS,
  NOTICE_TIP_MS,
  noticeLength,
  noticeTexts,
  playerRows,
  resultRows,
  shareText,
  scoreboardTexts,
  speedKmh,
  standingsTexts,
  stillThereText,
} from '../../src/ui/format';
import { DAY_TICKS } from '../../src/core/day-clock';
import type { End, Entry } from '../../src/net/standings';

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

describe('the standings (spec 014 FR-006, spec 047 FR-007)', () => {
  const out = (day: number, distance: number, overtakes = 0) =>
    ({ kind: 'out', tick: day * DAY_TICKS, day, distance, overtakes, own: true }) as const;
  const entries: Entry[] = [
    { n: 1, nick: 'Ana', name: 'Ana', end: out(1, 720, 1) },
    { n: 2, nick: 'Bia', name: 'Bia', end: { ...out(6, 14_400, 140), kind: 'won', day: 7 } },
    { n: 3, nick: 'Caio', name: 'Caio', end: out(6, 7200) },
  ];
  const best = { days: 6, distance: 14_400 };

  it('has the same rows for every viewer, the winner first, with overtakes and the reason (US4-1)', () => {
    const bia = standingsTexts(entries, 2, best, true, 'en');
    expect(bia?.heading).toBe('Bia wins!');
    // Caio is busted in the middle of day 3: two days completed, behind a winner on day 7.
    const caught = {
      kind: 'busted',
      tick: 2 * DAY_TICKS + 500,
      day: 3,
      distance: 9000,
      overtakes: 4,
      own: true,
    } as const;
    const withBust: Entry[] = [
      entries[0]!,
      entries[1]!,
      { n: 3, nick: 'Caio', name: 'Caio', end: caught },
    ];
    const rows = standingsTexts(withBust, 1, null, false, 'en')?.rows;
    expect(
      rows?.map((r) => [r.place, r.nickname, r.days, r.distance, r.overtakes, r.reason, r.own]),
    ).toEqual([
      [1, 'Bia', '6 days', '20.0 km', '140 overtakes', 'Winner', false],
      [2, 'Caio', '2 days', '12.5 km', '4 overtakes', 'Busted', false],
      [3, 'Ana', '0 days', '1.0 km', '1 overtake', 'Target missed', true],
    ]);
    expect(rows?.map((r) => r.kinds)).toEqual([['winner'], ['busted'], ['missed']]);
    expect(
      standingsTexts(withBust, 1, null, false, 'pt')?.rows.map((r) => [r.overtakes, r.reason]),
    ).toEqual([
      ['140 ultrapassagens', 'Vencedor'],
      ['4 ultrapassagens', 'Preso'],
      ['1 ultrapassagem', 'Meta não cumprida'],
    ]);
  });

  it('a busted winner shows both, a stopped player and one who left their reason (US1-1, US4-1)', () => {
    const ended: Entry[] = [
      {
        n: 1,
        nick: 'Ana',
        name: 'Ana',
        end: { kind: 'busted', tick: 1155, day: 1, distance: 390, overtakes: 0, own: true },
      },
      {
        n: 2,
        nick: 'Bia',
        name: 'Bia',
        end: { kind: 'stopped', tick: 1800, day: 1, distance: 0, overtakes: 0, own: true },
      },
      {
        n: 3,
        nick: 'Caio',
        name: 'Caio',
        end: { kind: 'released', tick: 900, day: 1, distance: 500, overtakes: 2, own: false },
      },
    ];
    const en = standingsTexts(ended, 1, null, false, 'en');
    expect(en?.heading).toBe('Ana wins!');
    expect(en?.rows.map((r) => [r.nickname, r.days, r.distance, r.reason, r.mark])).toEqual([
      ['Ana', '0 days', '0.5 km', 'Winner · Busted', 'winner'],
      ['Bia', '0 days', '0.0 km', 'Stopped driving', 'stopped'],
      ['Caio', '0 days', '0.6 km', 'Left', 'left'],
    ]);
    expect(standingsTexts(ended, 1, null, false, 'pt')?.rows.map((r) => r.reason)).toEqual([
      'Vencedor · Preso',
      'Parou de dirigir',
      'Saiu',
    ]);
    const stoppedWinner: Entry[] = [
      { n: 1, nick: 'Ana', name: 'Ana', end: { ...ended[1]!.end!, distance: 900 } },
      { n: 2, nick: 'Bia', name: 'Bia', end: ended[0]!.end },
    ];
    expect(standingsTexts(stoppedWinner, 1, null, false, 'en')?.rows[0]).toMatchObject({
      reason: 'Winner · Stopped driving',
      kinds: ['winner', 'stopped'],
    });
    expect(standingsTexts(stoppedWinner, 1, null, false, 'pt')?.rows[0]?.reason).toBe(
      'Vencedor · Parou de dirigir',
    );
  });

  it('two busts on one tick: the first by marks wins, busted (spec 047 FR-001)', () => {
    const bust = (tick: number, distance: number) =>
      ({ kind: 'busted', tick, day: 1, distance, overtakes: 0, own: true }) as const;
    const tie: Entry[] = [
      { n: 1, nick: 'Ana', name: 'Ana', end: bust(1004, 300) },
      { n: 2, nick: 'Bia', name: 'Bia', end: bust(1004, 400) },
    ];
    const texts = standingsTexts(tie, 1, null, false, 'en');
    expect(texts?.heading).toBe('Bia wins!');
    expect(texts?.rows.map((r) => [r.number, r.mark, r.reason])).toEqual([
      [2, 'winner', 'Winner · Busted'],
      [1, 'busted', 'Busted'],
    ]);
  });
});

describe('the scoreboard of every player (spec 014 FR-004, spec 047 FR-006)', () => {
  const out = (day: number, distance: number) =>
    ({ kind: 'out', tick: day * DAY_TICKS, day, distance, overtakes: 0, own: true }) as const;
  const entries: Entry[] = [
    { n: 1, nick: 'Ana', name: 'Ana', end: null },
    { n: 2, nick: 'Bia', name: 'Bia', end: out(1, 5000) },
    { n: 3, nick: 'Caio', name: 'Caio', end: null },
    { n: 4, nick: 'Davi', name: 'Davi', end: out(2, 400) },
  ];
  const cars = new Map([
    [1, { distance: 9000, left: 7, mark: { day: 2, distance: 9000 } }],
    [3, { distance: 9100, left: 0, mark: { day: 2, distance: 9100 } }],
  ]);
  const start = { distance: 0, left: 60, mark: { day: 1, distance: 0 } };
  const shown = (language: 'en' | 'pt') =>
    playerRows(entries, cars, start, 1, language).map((r) => [
      r.place,
      r.nickname,
      r.text,
      r.racing,
      r.own,
    ]);

  it('has everyone by mark, "{n} left" for the racing ones and the day the others went out (US3-4)', () => {
    expect(shown('en')).toEqual([
      [1, 'Caio', '0 left', true, false],
      [2, 'Ana', '7 left', true, true],
      [3, 'Davi', 'Out · day 2', false, false],
      [4, 'Bia', 'Out · day 1', false, false],
    ]);
    expect(shown('pt')[1]?.[2]).toBe('faltam 7');
    expect(shown('pt')[3]?.[2]).toBe('Fora · dia 1');
  });

  it('reads "Stopped · day {n}" and "Left · day {n}", those who left last (US3-4)', () => {
    const ended: Entry[] = [
      {
        n: 1,
        nick: 'Ana',
        name: 'Ana',
        end: { kind: 'released', tick: 900, day: 1, distance: 9000, overtakes: 0, own: false },
      },
      {
        n: 2,
        nick: 'Bia',
        name: 'Bia',
        end: { kind: 'stopped', tick: 1800, day: 1, distance: 10, overtakes: 0, own: true },
      },
      { n: 3, nick: 'Caio', name: 'Caio', end: null },
    ];
    const en = playerRows(ended, cars, start, 3, 'en').map((r) => r.text);
    expect(en).toEqual(['0 left', 'Stopped · day 1', 'Left · day 1']);
    const pt = playerRows(ended, cars, start, 3, 'pt').map((r) => r.text);
    expect(pt).toEqual(['faltam 0', 'Parou · dia 1', 'Saiu · dia 1']);
  });

  it('ranks a busted player ahead by mark above the one still racing (spec 047 FR-006, issue #208)', () => {
    const busted = { kind: 'busted', tick: 1004, day: 1, distance: 500, overtakes: 0, own: true };
    const table: Entry[] = [
      { n: 1, nick: 'Bia', name: 'Bia', end: null },
      { n: 2, nick: 'Ana', name: 'Ana', end: busted as End },
    ];
    const bia = new Map([[1, { distance: 450, left: 60, mark: { day: 1, distance: 400 } }]]);
    expect(
      playerRows(table, bia, start, 3, 'en').map((r) => [r.place, r.nickname, r.text]),
    ).toEqual([
      [1, 'Ana', 'Busted · day 1'],
      [2, 'Bia', '60 left'],
    ]);
  });

  it('shows the day’s target for a player not heard from yet', () => {
    const rows = playerRows(entries.slice(0, 1), new Map(), start, 2, 'en');
    expect(rows[0]).toMatchObject({ text: '60 left', distance: 0, own: false });
  });

  it('puts a message on the row of a player who took part, racing or out (spec 015 US3-3)', () => {
    const say = { id: 6, at: 0 } as const;
    const rows = (raced: boolean) =>
      playerRows(entries, cars, start, 1, 'pt', (n) => (n === 1 || n === 4 ? say : null), [
        { n: 1, raced: true },
        { n: 4, raced },
      ]).map((row) => [row.number, row.text, row.says]);
    expect(rows(true)).toEqual([
      [3, 'faltam 0', ''],
      [1, 'faltam 7', 'Foi por pouco!'],
      [4, 'Fora · dia 2', 'Foi por pouco!'],
      [2, 'Fora · dia 1', ''],
    ]);
    // Davi has left and a newcomer in the lobby has the number 4 now.
    expect(rows(false)[2]).toEqual([4, 'Fora · dia 2', '']);
  });

  it('says a player busted by the police is out on the day of the bust (spec 026 FR-004)', () => {
    const caught = {
      kind: 'busted',
      tick: 1004,
      day: 1,
      distance: 397,
      overtakes: 0,
      own: true,
    } as const;
    const rows = playerRows(
      [entries[0]!, { n: 2, nick: 'Bia', name: 'Bia', end: caught }],
      cars,
      start,
      1,
      'en',
    );
    expect(rows[1]).toMatchObject({ nickname: 'Bia', text: 'Busted · day 1', racing: false });
    const pt = playerRows(
      [entries[0]!, { n: 2, nick: 'Bia', name: 'Bia', end: caught }],
      cars,
      start,
      1,
      'pt',
    );
    expect(pt[1]?.text).toBe('Preso · dia 1');
    expect(noticeTexts(caught, false, 'en')).toEqual({
      text: 'Busted on day 1',
      days: 'Days completed: 0',
      distance: 'Distance: 0.5 km',
      newBest: '',
      reason: '',
      tip: '',
    });
    expect(noticeTexts({ ...caught, tick: DAY_TICKS }, false, 'pt').text).toBe('Preso no dia 1');
  });

  it('tells a player who stopped driving their day, with the mark (spec 047 US2-5)', () => {
    const stopped = {
      kind: 'stopped',
      tick: 1800,
      day: 1,
      distance: 0,
      overtakes: 0,
      own: true,
    } as const;
    expect(noticeTexts(stopped, false, 'en')).toEqual({
      text: 'Stopped driving on day 1',
      days: 'Days completed: 0',
      distance: 'Distance: 0.0 km',
      newBest: '',
      reason: '',
      tip: '',
    });
    expect(noticeTexts({ ...stopped, day: 3 }, false, 'pt').text).toBe('Parou de dirigir no dia 3');
    // Spec 050 FR-006: a player who stopped driving gets no reason line and no tip.
    expect(noticeTexts(stopped, false, 'en', 'x', 'y')).toMatchObject({ reason: '', tip: '' });
  });

  it('stays 8 s with a tip and 4 s without (spec 050 FR-006, US3-1)', () => {
    const withTip = noticeTexts(out(2, 7200), false, 'en', 'A reason', 'A tip');
    expect(noticeLength(withTip)).toBe(NOTICE_TIP_MS);
    expect(NOTICE_TIP_MS).toBe(8000);
    expect(noticeLength(noticeTexts(out(2, 7200), false, 'en', 'A reason'))).toBe(NOTICE_MS);
    expect(NOTICE_MS).toBe(4000);
    // A player who stopped driving has no tip, so spec 047's 4 s.
    expect(
      noticeLength(noticeTexts({ ...out(2, 7200), kind: 'stopped' }, false, 'en', 'x', 'y')),
    ).toBe(NOTICE_MS);
  });

  it('carries the reason and the tip of a bust or a missed target (spec 050 FR-006, US3-2)', () => {
    const texts = noticeTexts(out(2, 7200), false, 'en', 'A reason', 'A tip');
    expect(texts).toMatchObject({ text: 'Out on day 2', reason: 'A reason', tip: 'A tip' });
  });

  it('tells the eliminated player their day, days and distance (US1-2)', () => {
    expect(noticeTexts(out(2, 7200), true, 'en')).toEqual({
      text: 'Out on day 2',
      days: 'Days completed: 1',
      distance: 'Distance: 10.0 km',
      newBest: 'New best!',
      reason: '',
      tip: '',
    });
    expect(noticeTexts(out(1, 7200), false, 'pt')).toEqual({
      text: 'Eliminado no dia 1',
      days: 'Dias completos: 0',
      distance: 'Distância: 10,0 km',
      newBest: '',
      reason: '',
      tip: '',
    });
  });
});

describe('the warning and the missing line (spec 047 FR-005, FR-006, SC-003)', () => {
  it('counts the warning down from 10 at idle 1 200 to 1 at 1 799', () => {
    expect(stillThereText(1199, 'en')).toBe('');
    expect(stillThereText(1200, 'en')).toBe('Still there? 10');
    expect(stillThereText(1259, 'en')).toBe('Still there? 10');
    expect(stillThereText(1260, 'pt')).toBe('Ainda está aí? 9');
    expect(stillThereText(1799, 'pt')).toBe('Ainda está aí? 1');
  });

  it('writes the line in both languages, the km from tenths, never 0.0', () => {
    const best = { n: 1, day: 1, distance: 390 };
    const line = (kind: 'pass' | 'needs' | 'stopped', tenths: number, seconds = 30) =>
      ({ whose: 2, kind, tenths, seconds, best }) as const;
    expect(missingLineText(line('pass', 5), 'Bia', 'en')).toBe('0.5 km more to win');
    expect(missingLineText(line('pass', 5), 'Bia', 'pt')).toBe('Mais 0,5 km para vencer');
    expect(missingLineText(line('needs', 1), 'Bia', 'en')).toBe('Bia needs 0.1 km more to win');
    expect(missingLineText(line('needs', 23), 'Bia', 'pt')).toBe(
      'Bia precisa de mais 2,3 km para vencer',
    );
    expect(missingLineText(line('stopped', 5, 17), 'Bia', 'en')).toBe('Bia stopped driving: 17');
    expect(missingLineText(line('stopped', 5, 17), 'Bia', 'pt')).toBe('Bia parou de dirigir: 17');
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
