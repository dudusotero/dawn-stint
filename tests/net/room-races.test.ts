import { describe, expect, it } from 'vitest';
import { countRoomRace, earnsBestOfThree, type RoomRaces } from '../../src/net/room-races';
import type { EndKind } from '../../src/net/standings';

function play(ends: readonly (EndKind | null)[], code = 'ABCD'): RoomRaces | null {
  let count: RoomRaces | null = null;
  ends.forEach((kind, i) => (count = countRoomRace(count, code, i + 1, kind)));
  return count;
}

describe('"Best of three" (spec 051 FR-008, SC-004, T041)', () => {
  it('the third counted race earns it: out, busted and won count', () => {
    expect(earnsBestOfThree(play(['out', 'busted']))).toBe(false);
    expect(play(['out', 'busted', 'won'])?.races).toBe(3);
    expect(earnsBestOfThree(play(['out', 'busted', 'won']))).toBe(true);
  });

  it('Left and Stopped driving do not count', () => {
    expect(play(['out', 'stopped', 'won'])?.races).toBe(2);
    expect(earnsBestOfThree(play(['out', 'released', 'stopped', 'won']))).toBe(false);
    expect(earnsBestOfThree(play(['out', 'stopped', 'won', 'out']))).toBe(true);
  });

  it('a race counts once, also told again, and not before its end', () => {
    let count = countRoomRace(null, 'ABCD', 1, null);
    expect(count).toBeNull();
    count = countRoomRace(count, 'ABCD', 1, 'out');
    expect(countRoomRace(count, 'ABCD', 1, 'out')).toBe(count);
    expect(count?.races).toBe(1);
  });

  it('another room, or the same code made again, starts the count again', () => {
    const two = play(['out', 'won']);
    expect(countRoomRace(two, 'WXYZ', 3, 'out')?.races).toBe(1);
    // A room made again under the code numbers its races from 1.
    expect(countRoomRace(two, 'ABCD', 1, 'out')?.races).toBe(1);
    // Made again with the same race number as the last one seen: told apart by its seed.
    const seeded = countRoomRace(null, 'ABCD', 1, 'out', 11);
    expect(countRoomRace(seeded, 'ABCD', 1, 'out', 11)).toBe(seeded);
    const again = countRoomRace(seeded, 'ABCD', 1, 'won', 12);
    expect(again).not.toBe(seeded);
    expect(again?.races).toBe(1);
    expect(again?.lastSeed).toBe(12);
    // Leaving the room drops the count (main.ts sets it to null): the next race is the first.
    expect(countRoomRace(null, 'ABCD', 3, 'out')?.races).toBe(1);
  });
});
