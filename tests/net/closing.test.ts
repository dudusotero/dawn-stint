/**
 * Spec 047 FR-006, SC-003, US3 scenarios 1 to 3: what the last one racing is missing, the same on
 * every page.
 */
import { describe, expect, it } from 'vitest';
import { missingLine, type CarIdle } from '../../src/net/closing';
import type { End, Entry } from '../../src/net/standings';

const busted = (distance: number, day = 1): End => ({
  kind: 'busted',
  tick: 1155,
  day,
  distance,
  overtakes: 0,
  own: true,
});
const left: End = { kind: 'released', tick: 900, day: 1, distance: 800, overtakes: 0, own: false };
const table = (...ends: (End | null)[]): Entry[] =>
  ends.map((end, i) => ({ n: i + 1, nick: `P${i + 1}`, name: `P${i + 1}`, end }));
const car = (distance: number, idle = 0, driven = true, day = 1): CarIdle => ({
  mark: { day, distance },
  idle,
  driven,
});
const cars = (n: number, idle: CarIdle) => new Map([[n, idle]]);

describe('the missing line', () => {
  it('is null while two race, with no best (everyone else left), and once the mark passes', () => {
    expect(missingLine(table(null, null), 1, cars(2, car(0)))).toBeNull();
    expect(missingLine(table(left, null), 1, cars(2, car(0)))).toBeNull();
    expect(missingLine(table(busted(390), null), 1, cars(2, car(390.5)))).toBeNull();
    expect(missingLine(table(busted(390), null), 1, cars(2, car(0, 0, true, 2)))).toBeNull();
  });

  it('says pass on the last player’s own page, also while nobody drives, from the stopped mark', () => {
    expect(missingLine(table(busted(390), null), 2, cars(2, car(30)))).toMatchObject({
      whose: 2,
      kind: 'pass',
      tenths: 5,
    });
    expect(missingLine(table(busted(390), null), 2, cars(2, car(30, 900, false)))).toMatchObject({
      kind: 'pass',
      tenths: 5,
      seconds: 15,
    });
  });

  it('says needs while driven and stopped when not on the other pages, the same numbers', () => {
    const entries = table(busted(390), null, busted(100));
    const driven = missingLine(entries, 1, cars(2, car(30)));
    expect(driven).toMatchObject({ kind: 'needs', tenths: 5, best: { n: 1, distance: 390 } });
    expect(missingLine(entries, 3, cars(2, car(30)))).toEqual(driven);
    expect(missingLine(entries, 1, cars(2, car(30, 780, false)))).toMatchObject({
      kind: 'stopped',
      seconds: 17,
    });
    expect(missingLine(entries, 1, cars(2, car(0, 0, false)))).toMatchObject({
      kind: 'stopped',
      seconds: 30,
    });
  });

  it('is the best’s shown km minus the player’s, both rounded down to a tenth, at least 0.1', () => {
    const entries = table(busted(390), null);
    // 390 m shows 0.5 km; 30 m shows 0.0 km.
    expect(missingLine(entries, 1, cars(2, car(30)))?.tenths).toBe(5);
    // The issue's case: a mark the standings show as 0.6 km, a page at 0.0 km reads 0.6, not 0.7.
    const six = table(busted(490), null);
    expect(missingLine(six, 1, cars(2, car(0)))?.tenths).toBe(6);
    expect(missingLine(six, 1, cars(2, car(71.9)))?.tenths).toBe(6);
    expect(missingLine(six, 1, cars(2, car(72)))?.tenths).toBe(5);
    // Both in the same shown tenth: the floor.
    expect(missingLine(entries, 1, cars(2, car(389.9)))?.tenths).toBe(1);
    expect(missingLine(entries, 1, cars(2, car(390)))?.tenths).toBe(1);
    // A stopped mark on an earlier day with a distance beyond the best's.
    const later = table(busted(7300, 2), null);
    expect(missingLine(later, 1, cars(2, car(7250, 0, true, 1)))?.tenths).toBe(1);
    let previous = Infinity;
    for (let d = 0; d < 390; d += 0.7) {
      const line = missingLine(entries, 1, cars(2, car(d)))!;
      // Adds up on screen: what the scoreboard shows plus the line is what the standings show.
      expect(line.tenths).toBe(Math.max(1, 5 - Math.floor(d / 72)));
      expect(line.tenths).toBeLessThanOrEqual(previous);
      expect(previous - line.tenths).toBeLessThanOrEqual(previous === Infinity ? Infinity : 1);
      previous = line.tenths;
    }
  });

  it('counts from the car’s place on the last player’s own page, and goes once it is past the best', () => {
    const entries = table(busted(390), null);
    // Stopped 10 s: the mark stays at 150 m (0.2 km) while the car rolls on to 300 m (0.4 km).
    const rolled: CarIdle = { ...car(150, 700, false), place: { day: 1, distance: 300 } };
    expect(missingLine(entries, 2, cars(2, rolled))).toMatchObject({ kind: 'pass', tenths: 1 });
    // The watchers keep the mark: "stopped driving", the rules' own number.
    expect(missingLine(entries, 1, cars(2, rolled))).toMatchObject({ kind: 'stopped', tenths: 3 });
    // The car past the best mark: no line on its own page (the win comes at the next command).
    const past: CarIdle = { ...car(150, 700, false), place: { day: 1, distance: 400 } };
    expect(missingLine(entries, 2, cars(2, past))).toBeNull();
    expect(missingLine(entries, 1, cars(2, past))).toMatchObject({ kind: 'stopped' });
    // A place on a later day is past the best whatever its distance.
    const nextDay: CarIdle = { ...car(150, 700, false), place: { day: 2, distance: 380 } };
    expect(missingLine(entries, 2, cars(2, nextDay))).toBeNull();
  });

  it('gives the seconds left as ceil((1800 − idle) / 60)', () => {
    const entries = table(busted(390), null);
    const at = (idle: number) => missingLine(entries, 1, cars(2, car(0, idle, false)))?.seconds;
    expect([at(600), at(601), at(1740), at(1799)]).toEqual([20, 20, 1, 1]);
  });

  it('is null with nothing known of the last player’s car', () => {
    expect(missingLine(table(busted(390), null), 1, new Map())).toBeNull();
  });
});
