import { describe, expect, it } from 'vitest';
import {
  BEAT_MS,
  ENTRY_MS,
  MAX_LISTED,
  SILENT_MS,
  encodeList,
  isFull,
  isListed,
  listView,
  listed,
  parseList,
  report,
  sweep,
  type ListEntries,
} from '../../src/net/open-rooms';
import { CODE_LETTERS, advance, createRoom, join, leave, setOpen, start } from '../../src/net/room';

const PARAMS = { seed: 9, target: null, day: null };

function seated(count: number) {
  let room = createRoom('ABCD');
  for (let i = 1; i <= count; i++) {
    const joined = join(room, {
      seat: `seat-key-${i}-00000000`,
      nickname: 'P',
      car: 'earlyRiser',
      create: i === 1,
    });
    if (!joined.ok) throw new Error(joined.error);
    room = joined.room;
  }
  return room;
}

describe('which rooms are listed (spec 015 FR-002)', () => {
  it('an open room in its lobby: off from the start in the race, back after it (US1-3)', () => {
    const open = setOpen(seated(2), 1, true);
    expect(isListed(seated(2), 0, 0)).toBe(false);
    expect(isListed(open, 0, 0)).toBe(true);
    // Spec 049: the race starts at the press, with no countdown.
    const race = start(open, 1, PARAMS, 0)!;
    expect(isListed(race, 0, 0)).toBe(false);
    expect(isListed(race, 3000, 3000)).toBe(false);
    const over = { ...race, seats: race.seats.map((seat) => ({ ...seat, racing: false })) };
    expect(isListed(advance(over), 9000, 9000)).toBe(true);
    expect(isListed(setOpen(open, 1, false), 0, 0)).toBe(false);
  });

  it('not without a player, nor 40 s after the last sign of life: off within 60 s', () => {
    const open = setOpen(seated(1), 1, true);
    expect(isListed(leave(open, 1, 0), 0, 0)).toBe(false);
    expect(isListed(open, 0, SILENT_MS - 1)).toBe(true);
    expect(isListed(open, 0, SILENT_MS)).toBe(false);
    expect(SILENT_MS + BEAT_MS).toBeLessThan(60_000);
  });
});

describe('the entries', () => {
  it('the latest first, a changed count in its place, gone at 0 or after 40 s', () => {
    let entries: ListEntries = [];
    entries = report(entries, 'AAAA', 1, 0);
    entries = report(entries, 'BBBB', 2, 10);
    entries = report(entries, 'AAAA', 3, 20);
    expect(listed(entries)).toEqual([
      { code: 'BBBB', players: 2 },
      { code: 'AAAA', players: 3 },
    ]);
    expect(sweep(entries, 10 + ENTRY_MS - 1)).toBe(entries);
    expect(listed(sweep(entries, 10 + ENTRY_MS))).toEqual([{ code: 'AAAA', players: 3 }]);
    expect(listed(report(entries, 'BBBB', 0, 30))).toEqual([{ code: 'AAAA', players: 3 }]);
    expect(report(entries, 'CCCC', 0, 30)).toBe(entries);
  });

  it('a page gets the code and the count only, of 20 rooms at most', () => {
    let entries: ListEntries = [];
    for (const letter of CODE_LETTERS) entries = report(entries, `AAA${letter}`, 8, 0);
    const rooms = listed(entries);
    expect(rooms).toHaveLength(MAX_LISTED);
    expect(rooms[0]).toEqual({ code: 'AAAZ', players: 8 });
    expect(parseList(encodeList(rooms))).toEqual(rooms);
    expect(isFull(rooms[0]!)).toBe(true);
    expect(isFull({ code: 'ABCD', players: 7 })).toBe(false);
  });
});

describe('the list on a page', () => {
  it('reads only exactly the contract’s shape', () => {
    expect(parseList('{"t":"list","rooms":[["ABCD",3],["EFGH",8]]}')).toEqual([
      { code: 'ABCD', players: 3 },
      { code: 'EFGH', players: 8 },
    ]);
    const many = [...CODE_LETTERS].slice(0, 21).map((letter) => [`AAA${letter}`, 1]);
    for (const bad of [
      'no',
      'null',
      '{"t":"room","rooms":[]}',
      '{"t":"list"}',
      '{"t":"list","rooms":{}}',
      '{"t":"list","rooms":[],"x":1}',
      '{"t":"list","rooms":[["ABCI",3]]}',
      '{"t":"list","rooms":[["ABCD",0]]}',
      '{"t":"list","rooms":[["ABCD",9]]}',
      '{"t":"list","rooms":[["ABCD",1.5]]}',
      '{"t":"list","rooms":[["ABCD","3"]]}',
      '{"t":"list","rooms":[["ABCD",3,"Ana"]]}',
      '{"t":"list","rooms":[["ABCD",3],["ABCD",4]]}',
      JSON.stringify({ t: 'list', rooms: many }),
    ]) {
      expect(parseList(bad), bad).toBeNull();
    }
  });

  it('says there is no room only with an answer in hand (US2-3)', () => {
    expect(listView('connecting', [])).toBe('connecting');
    expect(listView('failed', [])).toBe('failed');
    expect(listView('open', [])).toBe('empty');
    expect(listView('open', [{ code: 'ABCD', players: 1 }])).toBe('rooms');
  });
});
