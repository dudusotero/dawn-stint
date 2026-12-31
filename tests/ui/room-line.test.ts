import { describe, expect, it } from 'vitest';
import { TEXT, ACHIEVEMENT_TEXT } from '../../src/ui/text';
import {
  countLine,
  countLineText,
  countMsLeft,
  countSeconds,
  joinedLine,
  joinedPlayers,
  standingsLine,
} from '../../src/ui/room-line';
import { ACHIEVEMENTS } from '../../src/core/achievements';

describe('the room’s line (spec 051 FR-001, FR-005, SC-001)', () => {
  it('the count in both languages, exactly', () => {
    expect(countLineText(countLine(TEXT.en, 'Ana', 15))).toBe('Ana wants a rematch: 15');
    expect(countLineText(countLine(TEXT.pt, 'Ana', 15))).toBe('Ana quer revanche: 15');
    expect(countLine(TEXT.en, 'Ana', 7)).toEqual({
      before: 'Ana wants a rematch: ',
      seconds: 7,
      after: '',
      name: 'Ana',
    });
  });

  it('the seconds are rounded up, 15 at the press and 1 in the last second', () => {
    expect([15_000, 14_001, 14_000, 1000, 999, 1, 0].map(countSeconds)).toEqual([
      15, 15, 14, 1, 1, 1, 1,
    ]);
    expect(countMsLeft(12_000, 1000, 3500)).toBe(9500);
    expect(countMsLeft(12_000, 1000, 900)).toBe(12_000);
    expect(countMsLeft(2000, 0, 5000)).toBe(0);
  });

  it('who joined, in both languages', () => {
    expect(joinedLine(TEXT.en, ['Duda'])?.text).toBe('Duda joined the room');
    expect(joinedLine(TEXT.pt, ['Duda'])?.text).toBe('Duda entrou na sala');
    expect(joinedLine(TEXT.en, ['Duda', 'Caio'])).toMatchObject({
      kind: 'joined',
      text: '2 players joined the room',
      n: 2,
    });
    expect(joinedLine(TEXT.pt, ['Duda', 'Caio'])?.text).toBe('2 jogadores entraram na sala');
    expect(joinedLine(TEXT.en, [])).toBeNull();
  });

  it('those who joined are the connected players who did not race the race', () => {
    const players = [
      { n: 1, connected: true, raced: true },
      { n: 2, connected: true, raced: false },
      { n: 3, connected: false, raced: false },
      { n: 4, connected: true, raced: false },
    ];
    expect(joinedPlayers(players)).toEqual([2, 4]);
  });

  it('the count takes the joined line’s place; with neither the place stays empty', () => {
    const count = countLine(TEXT.en, 'Caio', 12);
    expect(standingsLine(TEXT.en, count, ['Duda'])).toMatchObject({
      kind: 'count',
      text: 'Caio wants a rematch: 12',
      names: ['Caio'],
    });
    expect(standingsLine(TEXT.en, null, ['Duda']).kind).toBe('joined');
    expect(standingsLine(TEXT.en, null, [])).toEqual({ kind: 'none', text: '' });
  });

  it('"Best of three" is the 30th achievement, after "Third time lucky", in both languages', () => {
    expect(ACHIEVEMENTS).toHaveLength(31);
    expect(ACHIEVEMENTS.slice(-3, -1)).toEqual(['thirdTimeLucky', 'bestOfThree']);
    expect(ACHIEVEMENT_TEXT.en.bestOfThree).toEqual({
      name: 'Best of three',
      condition: 'Race 3 times in the same room',
    });
    expect(ACHIEVEMENT_TEXT.pt.bestOfThree).toEqual({
      name: 'Melhor de três',
      condition: 'Corra 3 vezes na mesma sala',
    });
    expect([TEXT.en.rematch, TEXT.pt.rematch]).toEqual(['Rematch', 'Revanche']);
  });
});
