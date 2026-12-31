import { describe, expect, it } from 'vitest';
import type { JoinErrorCode } from '../../src/net/protocol';
import { nextTry, type Attempt } from '../../src/net/rejoin';
import { LOBBY_HOLD_MS, createRoom, expire, join, lose, type Room } from '../../src/net/room';

/** The relay's room object as `worker/room-object.ts` applies the rules, with a clock of our own. */
class Relay {
  room: Room | null = null;
  readonly code: string;
  constructor(code: string) {
    this.code = code;
  }
  settle(now: number): void {
    if (this.room) this.room = expire(this.room, now);
  }
  hello(seat: string, nickname: string, create: boolean, now: number) {
    this.settle(now);
    // A room whose last player left has ended: a new one starts fresh under the same code.
    const room =
      this.room === null || this.room.seats.length === 0 ? createRoom(this.code) : this.room;
    const result = join(room, { seat, nickname, car: 'earlyRiser', create });
    if (result.ok) this.room = result.room;
    return result;
  }
  drop(number: number, now: number): void {
    if (this.room) this.room = lose(this.room, number, now);
  }
}

/** A page as `session.ts` tries: its seat key, its attempt and what it ends with. */
class Page {
  number: number | null = null;
  again = 0;
  refused: JoinErrorCode | null = null;
  private tries: Attempt;
  readonly seat: string;
  readonly nickname: string;
  constructor(seat: string, nickname: string, options: { create: boolean; remake: boolean }) {
    this.seat = seat;
    this.nickname = nickname;
    this.tries = {
      create: options.create,
      remake: options.remake,
      fresh: options.create,
      freshTries: 0,
    };
  }
  /** Sends its hello and the tries that follow at once, as the session does. */
  arrive(relay: Relay, now: number): void {
    for (let i = 0; i < 4; i++) {
      const result = relay.hello(this.seat, this.nickname, this.tries.create, now);
      if (result.ok) {
        this.number = result.number;
        this.tries = { create: false, remake: true, fresh: false, freshTries: 0 };
        return;
      }
      const next = nextTry(this.tries, result.error);
      if (next.do !== 'retry') {
        this.refused = result.error;
        return;
      }
      this.tries = next.attempt;
      if (next.again) this.again += 1;
    }
  }
}

const S = 1000;

/** Bia made room NUSM and is seated in it, alone. */
function biaAlone() {
  const relay = new Relay('NUSM');
  const bia = new Page('bia-seat', 'Bia', { create: true, remake: false });
  bia.arrive(relay, 0);
  return { relay, bia };
}

function bothIn(relay: Relay, first: Page, second: Page): void {
  const room = relay.room!;
  expect(room.code).toBe('NUSM');
  expect(room.seats.map((s) => s.nickname).sort()).toEqual(['Bia', 'Caio']);
  expect(room.host).toBe(first.number);
  expect(second.number).not.toBe(first.number);
}

describe('a room’s link never dies (spec 051 FR-003, FR-004, SC-003)', () => {
  for (const later of [20 * S, 5 * 60 * S]) {
    it(`Caio’s Join through the link at ${later / S} s makes it again, Bia lands in it`, () => {
      const { relay, bia } = biaAlone();
      relay.drop(bia.number!, 0);
      const caio = new Page('caio-seat', 'Caio', { create: false, remake: true });
      caio.arrive(relay, later);
      expect([caio.number, caio.again, relay.room!.seats.length]).toEqual([1, 1, 1]);
      bia.arrive(relay, later + 10 * S);
      expect(bia.refused).toBeNull();
      bothIn(relay, caio, bia);
    });
  }

  it('Bia back first makes it again; Caio joins it later', () => {
    const { relay, bia } = biaAlone();
    relay.drop(bia.number!, 0);
    bia.arrive(relay, LOBBY_HOLD_MS + 5 * S);
    expect(bia.again).toBe(1);
    const caio = new Page('caio-seat', 'Caio', { create: false, remake: true });
    caio.arrive(relay, 60 * S);
    expect(caio.again).toBe(0);
    bothIn(relay, bia, caio);
  });

  it('both at the same moment: one makes it, the other gets `taken` and joins', () => {
    const { relay, bia } = biaAlone();
    relay.drop(bia.number!, 0);
    const caio = new Page('caio-seat', 'Caio', { create: false, remake: true });
    const at = 20 * S;
    // Both hellos reach the relay before either create: both are told `no-room`.
    expect(relay.hello(bia.seat, 'Bia', false, at).ok).toBe(false);
    expect(relay.hello(caio.seat, 'Caio', false, at).ok).toBe(false);
    // Then Bia's create lands first and Caio's create is answered `taken`.
    bia.arrive(relay, at);
    caio.arrive(relay, at);
    bothIn(relay, bia, caio);
  });

  it('a page reloaded after its room ended rejoins with its seat key and makes it again', () => {
    const { relay, bia } = biaAlone();
    relay.drop(bia.number!, 0);
    const reloaded = new Page('bia-seat', 'Bia', { create: false, remake: true });
    reloaded.arrive(relay, 30 * S);
    expect([reloaded.number, reloaded.again, relay.room!.host]).toEqual([1, 1, 1]);
  });

  it('a code typed in the form still gets “No room has that code”', () => {
    const { relay, bia } = biaAlone();
    relay.drop(bia.number!, 0);
    const typed = new Page('dana-seat', 'Dana', { create: false, remake: false });
    typed.arrive(relay, 20 * S);
    expect([typed.number, typed.refused]).toEqual([null, 'no-room']);
  });

  it('a room still there is simply joined, and a full one refuses', () => {
    const { relay } = biaAlone();
    const pages = Array.from(
      { length: 8 },
      (_, i) => new Page(`s${i}`, `P${i}`, { create: false, remake: true }),
    );
    for (const page of pages) page.arrive(relay, S);
    expect(pages.filter((p) => p.number !== null)).toHaveLength(7);
    expect(pages[7]!.refused).toBe('full');
  });
});
