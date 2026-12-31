import { describe, expect, it } from 'vitest';
import { shownName } from '../../src/net/names';
import { isValidNickname, shownNickname } from '../../src/net/nickname';
import { createRoom, join, leave, start, type Room } from '../../src/net/room';

/** A room where each nickname joins in turn with its own seat key. */
function joined(nicks: readonly string[], room: Room = createRoom('NUSM')): Room {
  let next = room;
  nicks.forEach((nickname, i) => {
    const result = join(next, {
      seat: `seat-${next.nextOrder}-${i}`,
      nickname,
      car: 'earlyRiser',
      create: next.seats.length === 0,
    });
    if (!result.ok) throw new Error(result.error);
    next = result.room;
  });
  return next;
}
const names = (room: Room) => room.seats.map((seat) => seat.name);
const without = (room: Room, name: string) => {
  const seat = room.seats.find((s) => s.name === name)!;
  return leave(room, seat.number, 0);
};

describe('repeated nicknames (spec 051 FR-007, SC-002)', () => {
  it('2, 3 and 8 Anas', () => {
    expect(names(joined(['Ana', 'Ana']))).toEqual(['Ana', 'Ana 2']);
    expect(names(joined(['Ana', 'Ana', 'Ana']))).toEqual(['Ana', 'Ana 2', 'Ana 3']);
    expect(names(joined(Array(8).fill('Ana')))).toEqual([
      'Ana',
      'Ana 2',
      'Ana 3',
      'Ana 4',
      'Ana 5',
      'Ana 6',
      'Ana 7',
      'Ana 8',
    ]);
  });

  it('“Ana 2” leaves and a new Ana is “Ana 2”; the first leaves and a new one is “Ana”', () => {
    const two = joined(['Ana', 'Ana']);
    expect(names(joined(['Ana'], without(two, 'Ana 2')))).toEqual(['Ana', 'Ana 2']);
    const firstGone = without(two, 'Ana');
    expect(names(firstGone)).toEqual(['Ana 2']);
    expect(names(joined(['Ana'], firstGone)).sort()).toEqual(['Ana', 'Ana 2']);
  });

  it('folds case and accents, cuts to at most 12 and decides a typed “Ana 2”', () => {
    expect(names(joined(['Ana', 'ANA', 'Aná']))).toEqual(['Ana', 'ANA 2', 'Aná 3']);
    const chumbo = names(joined(['Pé de Chumbo', 'Pé de Chumbo']));
    expect(chumbo).toEqual(['Pé de Chumbo', 'Pé de Chum 2']);
    expect(chumbo.every(isValidNickname)).toBe(true);
    expect(names(joined(['Ana', 'Ana', 'Ana 2']))).toEqual(['Ana', 'Ana 2', 'Ana 2 2']);
    // A trailing space is removed: the whole is at most 12.
    expect(shownName('Abcdefghi jk', ['Abcdefghi jk'])).toBe('Abcdefghi 2');
    expect(shownName('Bia', ['Ana'])).toBe('Bia');
  });

  it('a seat returning with its key keeps its name, and the race’s table carries it', () => {
    const two = joined(['Ana', 'Ana']);
    const back = join(two, {
      seat: two.seats[1]!.seat,
      nickname: 'Ana',
      car: 'earlyRiser',
      create: false,
    });
    expect(back.ok && names(back.room)).toEqual(['Ana', 'Ana 2']);
    const raced = start(two, two.host!, { seed: 1, target: null, day: null }, 0)!;
    expect(raced.race!.entries.map((e) => [e.nick, e.name])).toEqual([
      ['Ana', 'Ana'],
      ['Ana', 'Ana 2'],
    ]);
  });

  it('is shown the same on every page, the player’s own too, “Driver {n}” for a listed word', () => {
    expect(shownNickname('Ana', 2, 2, 'Driver {n}', 'Ana 2')).toBe('Ana 2');
    expect(shownNickname('Ana', 2, 1, 'Driver {n}', 'Ana 2')).toBe('Ana 2');
    expect(shownNickname('merda', 3, 1, 'Driver {n}', 'merda')).toBe('Driver 3');
    expect(shownNickname('merda', 3, 3, 'Driver {n}', 'merda')).toBe('merda');
    // A cut can make a listed word: the shown name is checked too.
    const cut = shownName('Super Cocky', ['Super Cocky']);
    expect(cut).toBe('Super Cock 2');
    expect(shownNickname('Super Cocky', 2, 1, 'Driver {n}', cut)).toBe('Driver 2');
  });
});
