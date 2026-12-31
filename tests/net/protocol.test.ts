import { describe, expect, it } from 'vitest';
import { CAR_IDS } from '../../src/assets/cars';
import { createRace } from '../../src/core/race';
import {
  MAX_AWAY_TICK,
  RATE_LIMIT,
  STATUS_LIMIT,
  NO_MESSAGES,
  PROTOCOL_VERSION,
  admit,
  byteLength,
  encodeClient,
  encodeServer,
  isAwayState,
  originAllowed,
  parseClient,
  parseServer,
  type ServerMessage,
  type Status,
} from '../../src/net/protocol';
import { acceptsHello } from '../../src/net/room';

const STATUS: Status = {
  tick: 123_456,
  distance: 80_765.4321,
  offset: -3.456,
  speed: 39.999,
  heading: -0.123456,
  left: 150,
  crash: true,
  overtakes: 312,
  idle: 0,
  driven: true,
  markDay: 12,
  markDistance: 80_700.1234,
};
/** A status's 13 fields after `"s"` with every new one valid (spec 047). */
const TAIL = ',0,0,1,1,0]';

const TABLE = {
  id: 1,
  entries: [
    { n: 1, nick: 'Ana', name: 'Ana', end: null },
    {
      n: 2,
      nick: 'Bia',
      name: 'Bia',
      end: { kind: 'out', tick: 10800, day: 1, distance: 1, overtakes: 0, own: true },
    },
    {
      n: 3,
      nick: 'Caio',
      name: 'Caio 2',
      end: { kind: 'released', tick: 0, day: 1, distance: 0, overtakes: 0, own: false },
    },
  ],
};

describe('a race’s ends (spec 014 research R11)', () => {
  it('an end round-trips within 100 bytes, also a win at tick 0', () => {
    const won = { kind: 'won', tick: 0, day: 1, distance: 0, overtakes: 0 } as const;
    const longest = {
      kind: 'out',
      tick: MAX_AWAY_TICK,
      day: 100,
      distance: 719_999.99,
      overtakes: 100_000,
    } as const;
    const stopped = { kind: 'stopped', tick: 1800, day: 1, distance: 0, overtakes: 0 } as const;
    for (const end of [won, longest, stopped]) {
      const text = encodeClient({ t: 'e', n: 8, end });
      expect(byteLength(text)).toBeLessThanOrEqual(STATUS_LIMIT);
      expect(parseClient(text)).toEqual({ t: 'e', n: 8, end });
    }
  });

  it('carries a bust by the police as kind 2, on any tick of a race but the first (spec 026 FR-004)', () => {
    const busted = { kind: 'busted', tick: 1004, day: 1, distance: 396.93, overtakes: 0 } as const;
    const text = encodeClient({ t: 'e', n: 3, end: busted });
    expect(text).toBe('["e",3,2,1004,1,396.93,0]');
    expect(byteLength(text)).toBeLessThanOrEqual(STATUS_LIMIT);
    expect(parseClient(text)).toEqual({ t: 'e', n: 3, end: busted });
    // A bust on a sunrise tick, before the day turns, is a bust too.
    expect(parseClient('["e",3,2,10800,1,7000,5]')).toMatchObject({ end: { kind: 'busted' } });
    expect(parseClient('["e",3,0,10800,1,7000,5]')).toMatchObject({ end: { kind: 'out' } });
    expect(parseClient('["e",3,1,10800,2,7000,5]')).toMatchObject({ end: { kind: 'won', day: 2 } });
    // Stopped driving (spec 047) is kind 3, with the mark's day and distance.
    expect(parseClient('["e",3,3,1800,1,0,0]')).toMatchObject({ end: { kind: 'stopped', day: 1 } });
  });

  it('sends any other end kind as 0, never -1, as before spec 026', () => {
    const released = { kind: 'released', tick: 10800, day: 1, distance: 12, overtakes: 0 } as const;
    const text = encodeClient({ t: 'e', n: 2, end: released });
    expect(text).toBe('["e",2,0,10800,1,12,0]');
    expect(parseClient(text)).toMatchObject({ end: { kind: 'out' } });
  });

  it('refuses an end out of its bounds', () => {
    for (const bad of [
      '["e",1,0,10800,100,0]',
      '["e",1,0,10800,1,100,0,0]',
      '["e",9,0,10800,1,100,0]',
      '["e",1,4,10800,1,100,0]',
      '["e",1,2,0,1,0,0]',
      '["e",1,3,0,1,0,0]',
      '["e",1,0,10801,1,100,0]',
      '["e",1,0,0,1,0,0]',
      '["e",1,1,-1,1,0,0]',
      '["e",1,1,1.5,1,0,0]',
      '["e",1,1,1080001,1,0,0]',
      '["e",1,0,10800,1,10181,0]',
      '["e",1,0,10800,1,-101,0]',
      '["e",1,0,10800,1,null,0]',
      '["e",1,0,10800,1,100,-1]',
      '["e",1,0,10800,1,100,100001]',
      '["e",1,0,10800,1,100,null]',
      '["e",1,0,10800,0,100,0]',
      '["e",1,0,10800,3,100,0]',
      '["e",1,2,500,2,100,0]',
    ]) {
      expect(parseClient(bad), bad).toBeNull();
    }
  });

  it('refuses a status no car can have', () => {
    for (const bad of [
      `["s",1080001,0,0,0,0,0,0${TAIL}`,
      `["s",60,157,0,0,0,0,0${TAIL}`,
      `["s",60,0,21,0,0,0,0${TAIL}`,
      `["s",60,0,0,61,0,0,0${TAIL}`,
      `["s",60,0,0,-1,0,0,0${TAIL}`,
      `["s",60,0,0,0,2,0,0${TAIL}`,
      // Spec 047: 12 or 14 fields, an idle count past 1 800, driven 2, a mark beyond the tick's day.
      '["s",60,0,0,0,0,0,0,0,0,1,1]',
      '["s",60,0,0,0,0,0,0,0,0,1,1,0,0]',
      '["s",60,0,0,0,0,0,0,0,1801,1,1,0]',
      '["s",60,0,0,0,0,0,0,0,0,2,1,0]',
      '["s",60,0,0,0,0,0,0,0,0,1,2,0]',
      '["s",60,0,0,0,0,0,0,0,0,1,0,0]',
      '["s",60,0,0,0,0,0,0,-1,0,1,1,0]',
      '["s",60,0,0,0,0,0,0,0,0,1,1,157]',
    ]) {
      expect(parseClient(bad), bad).toBeNull();
    }
  });

  it('a page drops a room whose table is malformed', () => {
    const [ana, bia, caio] = TABLE.entries;
    const parse = (race: unknown) =>
      parseServer(
        JSON.stringify({
          t: 'room',
          room: {
            code: 'ABCD',
            phase: 'race',
            host: 1,
            seed: 1,
            players: [],
            race,
            open: false,
            rematch: null,
          },
          elapsed: 1,
        }),
      );
    expect(parse(TABLE)).toMatchObject({ room: { race: TABLE } });
    // A player busted by the police (spec 026) in the middle of a day.
    const busted = {
      ...TABLE,
      entries: [ana, { ...bia, end: { ...bia?.end, kind: 'busted', tick: 1004 } }],
    };
    expect(parse(busted)).toMatchObject({ room: { race: busted } });
    // Stopped driving (spec 047), with its mark's day.
    const stopped = {
      ...TABLE,
      entries: [ana, { ...bia, end: { ...bia?.end, kind: 'stopped', tick: 1800, day: 1 } }],
    };
    expect(parse(stopped)).toMatchObject({ room: { race: stopped } });
    for (const bad of [
      undefined,
      {},
      { ...TABLE, id: 0 },
      { ...TABLE, entries: Array.from({ length: 9 }, (_, i) => ({ ...ana, n: i + 1 })) },
      { ...TABLE, entries: [ana, ana] },
      { ...TABLE, entries: [{ ...ana, nick: '<b>' }] },
      { ...TABLE, entries: [{ n: 1, nick: 'Ana' }] },
      { ...TABLE, entries: [{ ...bia, end: { ...bia?.end, kind: 'lost' } }] },
      { ...TABLE, entries: [{ ...bia, end: { ...bia?.end, kind: 'busted', tick: 0 } }] },
      { ...TABLE, entries: [{ ...bia, end: { ...bia?.end, tick: 5 } }] },
      { ...TABLE, entries: [{ ...bia, end: { ...bia?.end, distance: 1e9 } }] },
      { ...TABLE, entries: [{ ...bia, end: { ...bia?.end, overtakes: null } }] },
      { ...TABLE, entries: [{ ...bia, end: { ...bia?.end, own: 1 } }] },
      { ...TABLE, entries: [{ ...caio, end: { ...caio?.end, overtakes: null } }] },
      // Spec 047: the mark's day is required and bounded by the tick.
      { ...TABLE, entries: [{ ...bia, end: { ...bia?.end, day: undefined } }] },
      { ...TABLE, entries: [{ ...bia, end: { ...bia?.end, day: 3 } }] },
      { ...TABLE, entries: [{ ...bia, end: { ...bia?.end, kind: 'stopped', tick: 0 } }] },
    ]) {
      expect(parse(bad), JSON.stringify(bad)).toBeNull();
    }
  });
});

describe('messages (spec 013 FR-004, FR-008, SC-001)', () => {
  it('a status round-trips within 100 bytes', () => {
    const text = encodeClient({ t: 's', status: STATUS });
    expect(byteLength(text)).toBeLessThanOrEqual(STATUS_LIMIT);
    const parsed = parseClient(text);
    expect(parsed).toEqual({
      t: 's',
      status: {
        ...STATUS,
        distance: 80_765.43,
        offset: -3.46,
        speed: 40,
        heading: -0.1235,
        markDistance: 80_700.12,
      },
    });
    const forwarded = encodeServer({ t: 's', n: 3, status: STATUS });
    expect(parseServer(forwarded)).toMatchObject({ t: 's', n: 3 });
  });

  it('a worst-case status (spec 047) fits in 100 bytes and goes page → relay → page', () => {
    const worst: Status = {
      tick: MAX_AWAY_TICK,
      distance: 1_008_099.99,
      offset: -19.99,
      speed: 59.99,
      heading: -1.4999,
      left: 150,
      crash: true,
      overtakes: 100_000,
      idle: 1800,
      driven: false,
      markDay: 101,
      markDistance: 1_008_099.99,
    };
    const text = encodeClient({ t: 's', status: worst });
    expect(byteLength(text)).toBeLessThanOrEqual(STATUS_LIMIT);
    const parsed = parseClient(text);
    expect(parsed).toEqual({ t: 's', status: worst });
    const forwarded = encodeServer({ t: 's', n: 8, status: worst });
    expect(parseServer(forwarded)).toEqual({ t: 's', n: 8, status: worst });
  });

  it('a hello says the car: each one, none or an unknown one as the first (spec 022 US3-4)', () => {
    const hello = {
      t: 'hello',
      create: false,
      nick: 'Ana',
      seat: 'abcdefghijklmnop',
      v: 50,
    } as const;
    for (const car of CAR_IDS)
      expect(parseClient(encodeClient({ ...hello, car }))).toEqual({ ...hello, car });
    for (const car of [null, 'spaceship', 7, { id: 'heavyweight' }])
      expect(parseClient(JSON.stringify({ ...hello, car }))).toEqual({
        ...hello,
        car: 'earlyRiser',
      });
    // A page from before spec 047 says no version: it reads as 0 (spec 047 research R11).
    const old = Object.fromEntries(Object.entries(hello).filter(([key]) => key !== 'v'));
    expect(parseClient(JSON.stringify({ ...old, car: 'heavyweight' }))).toEqual({
      ...old,
      car: 'heavyweight',
      v: 0,
    });
    expect(parseClient(JSON.stringify({ ...hello, v: '50' }))).toBeNull();
    // The relay refuses another version (spec 051: 50), the parse only reads it.
    expect(parseClient(JSON.stringify({ ...hello, car: 'earlyRiser', v: 49 }))).toMatchObject({
      v: 49,
    });
    expect(acceptsHello({ v: 49 })).toBe(false);
    expect(acceptsHello({ v: PROTOCOL_VERSION })).toBe(true);
    expect(PROTOCOL_VERSION).toBe(52);
    expect(parseClient(JSON.stringify({ ...hello, car: 'heavyweight', color: 1 }))).toBeNull();
    expect(parseClient(JSON.stringify({ ...hello, color: 1 }))).toBeNull();
  });

  it('the room’s list gives each player’s car, the first one from an older relay', () => {
    const player = {
      n: 1,
      nick: 'Ana',
      name: 'Ana',
      connected: true,
      away: false,
      racing: false,
      raced: false,
    };
    const carOf = (extra: object) => {
      const players = [{ ...player, ...extra }];
      const room = {
        code: 'ABCD',
        phase: 'lobby',
        host: 1,
        seed: null,
        race: null,
        open: false,
        rematch: null,
      };
      const text = JSON.stringify({ t: 'room', room: { ...room, players }, elapsed: null });
      const message = parseServer(text);
      return message?.t === 'room' ? message.room.players[0]?.car : undefined;
    };
    for (const car of CAR_IDS) expect(carOf({ car })).toBe(car);
    expect([carOf({}), carOf({ car: 'spaceship' })]).toEqual(['earlyRiser', 'earlyRiser']);
  });

  it('a status is the text it was before the cars, with spec 047’s five fields after', () => {
    expect(encodeClient({ t: 's', status: STATUS })).toBe(
      '["s",123456,80765.43,-3.46,40,-0.1235,150,1,312,0,1,12,80700.12]',
    );
  });

  it('parses every page message exactly', () => {
    const seat = 'abcdefghijklmnop';
    expect(parseClient(`{"t":"hello","create":true,"nick":"Ana","seat":"${seat}"}`)).toEqual({
      t: 'hello',
      create: true,
      nick: 'Ana',
      seat,
      car: 'earlyRiser',
      v: 0,
    });
    expect(parseClient('{"t":"start","seed":7,"target":null,"day":2}')).toEqual({
      t: 'start',
      seed: 7,
      target: null,
      day: 2,
    });
    expect(parseClient('{"t":"back"}')).toEqual({ t: 'back' });
    expect(parseClient('{"t":"leave"}')).toEqual({ t: 'leave' });
    const state = createRace(7);
    expect(parseClient(JSON.stringify({ t: 'away', state }))).toEqual({ t: 'away', state });
  });

  it('refuses an away state the rules cannot step, or of another race', () => {
    const good = JSON.parse(JSON.stringify(createRace(7))) as Record<string, unknown>;
    expect(isAwayState(good, 7)).toBe(true);
    // Spec 047: an online race's idle count and mark, exactly; a race alone's state has none.
    const online = JSON.parse(JSON.stringify(createRace(7, { idle: true }))) as Record<
      string,
      unknown
    >;
    expect(isAwayState(online, 7)).toBe(true);
    const idle = { count: 1799, ever: true, mark: { day: 1, distance: 0 } };
    expect(isAwayState({ ...online, idle }, 7)).toBe(true);
    for (const bad of [
      { ...idle, count: 1800 },
      { ...idle, extra: 1 },
      { ...idle, ever: 1 },
      { ...idle, mark: { day: 2, distance: 0 } },
      { ...idle, mark: { day: 1, distance: 0, x: 1 } },
      { ...idle, ever: false, mark: { day: 1, distance: 5 } },
      null,
    ]) {
      expect(isAwayState({ ...online, idle: bad }, 7), JSON.stringify(bad)).toBe(false);
    }
    const car = good.car as Record<string, unknown>;
    const pursuit = { vehicleId: -5, start: 1546, end: 2446 };
    const fine = { tick: 12_000, roadDay: 2, added: 10, shown: 168 };
    const lastPass = { tick: 12_000, roadDay: 2, shown: 168, top: 168, reward: 0 };
    const police = {
      pursuit,
      fines: 1,
      lastFine: fine,
      outOfRace: [-5],
      lastPass,
      officerHit: null,
      stretch: null,
    };
    expect(isAwayState({ ...good, police }, 7)).toBe(true);
    // Spec 036 SC-003: a stretch under way and a pass with its top and reward parse exactly.
    const stretch = { roadDay: 3, top: 131 };
    expect(isAwayState({ ...good, police: { ...police, stretch } }, 7)).toBe(true);
    const clean = { ...lastPass, shown: 102, top: 111, reward: 1 };
    expect(isAwayState({ ...good, police: { ...police, lastPass: clean } }, 7)).toBe(true);
    expect(
      isAwayState({ ...good, police: { ...police, stretch: { roadDay: 2, top: 280 } } }, 7),
    ).toBe(true);
    // Spec 031 (plan D4): the trap's pass and the officer's road day parse exactly.
    expect(isAwayState({ ...good, police: { ...police, lastPass: null } }, 7)).toBe(true);
    expect(isAwayState({ ...good, police: { ...police, officerHit: 2 } }, 7)).toBe(true);
    expect(
      isAwayState({ ...good, police: { ...police, lastFine: { ...fine, added: 0 } } }, 7),
    ).toBe(true);
    // Spec 039 FR-008: the marks, the open stretches and the last close pass parse exactly.
    const close = {
      marks: 3,
      open: [
        { id: -4, gap: 0.21, touched: false },
        { id: 12, gap: -0.05, touched: true },
      ],
      last: { tick: 400, vehicleId: 9, side: 'left', lit: 3 },
      passes: 8,
      nitros: 1,
      chain: { length: 3, last: 400 },
      ended: { length: 2, tick: 120, by: 'time' },
    };
    expect(isAwayState({ ...good, close }, 7)).toBe(true);
    // Spec 052 FR-008: the chain and the last ended chain parse exactly.
    expect(isAwayState({ ...good, close: { ...close, chain: { length: 0, last: null } } }, 7)).toBe(
      true,
    );
    expect(isAwayState({ ...good, close: { ...close, ended: null } }, 7)).toBe(true);
    expect(
      isAwayState({ ...good, close: { ...close, ended: { length: 4, tick: 9, by: 'crash' } } }, 7),
    ).toBe(true);
    const noChain: Record<string, unknown> = { ...close };
    delete noChain.chain;
    const noEnded: Record<string, unknown> = { ...close };
    delete noEnded.ended;
    for (const bad of [
      noChain,
      noEnded,
      { ...close, chain: { length: 9, last: 400 } },
      { ...close, chain: { length: 2, last: null } },
      { ...close, chain: { length: 0, last: 400 } },
      { ...close, chain: { length: 2, last: 400, extra: 1 } },
      { ...close, chain: { length: 1.5, last: 400 } },
      { ...close, ended: { length: 0, tick: 9, by: 'time' } },
      { ...close, ended: { length: 9, tick: 9, by: 'time' } },
      { ...close, ended: { length: 2, tick: 9, by: 'police' } },
      { ...close, ended: { length: 2, tick: 9 } },
      // A chain's link or end is a tick of the race, never the -1 before its first.
      { ...close, chain: { length: 2, last: -1 } },
      { ...close, ended: { length: 2, tick: -1, by: 'crash' } },
    ]) {
      expect(isAwayState({ ...good, close: bad }, 7)).toBe(false);
    }
    for (const bad of [
      { ...good, close: undefined },
      { ...good, close: null },
      { ...good, close: { ...close, marks: 5 } },
      { ...good, close: { ...close, extra: 1 } },
      { ...good, close: { ...close, nitros: 9 } },
      { ...good, close: { ...close, open: [...close.open].reverse() } },
      { ...good, close: { ...close, open: [{ id: 1, gap: 0.2 }] } },
      { ...good, close: { ...close, open: [{ id: 1, gap: 1e300, touched: false }] } },
      { ...good, close: { ...close, last: { ...close.last, side: 'up' } } },
      { ...good, close: { ...close, last: { ...close.last, lit: 6 } } },
      { ...good, close: { ...close, last: { tick: 1, vehicleId: 2, side: 'left' } } },
    ]) {
      expect(isAwayState(bad, 7)).toBe(false);
    }
    for (const bad of [
      { ...good, tick: -1_000_000_000 },
      { ...good, tick: MAX_AWAY_TICK + 1 },
      { ...good, tick: 1.5 },
      { ...good, car: undefined },
      { ...good, crash: undefined },
      { ...good, traffic: undefined },
      { ...good, overtakes: { count: 0 } },
      { ...good, car: { ...car, speed: null } },
      { ...good, car: { ...car, distance: '1' } },
      { ...good, car: { ...car, distance: 1e300 } },
      { ...good, car: { ...car, distance: 101 } },
      { ...good, car: { ...car, distance: -1e300 } },
      { ...good, car: { ...car, speed: 1e300 } },
      { ...good, car: { ...car, speed: -1 } },
      { ...good, car: { ...car, offset: 1e300 } },
      { ...good, car: { ...car, heading: 1e300 } },
      { ...good, car: { ...car, slideTo: 1e300 } },
      { ...good, traffic: null },
      { ...good, weather: null },
      { ...good, day: null },
      { ...good, result: { days: 0, distance: 1, overtakes: 0, endTick: 1 } },
      // The police part (spec 026): exactly its fields, a pursuit 900 ticks long, a fine of 0 to 10.
      { ...good, police: undefined },
      { ...good, police: null },
      { ...good, police: { ...police, extra: 1 } },
      { ...good, police: { ...police, fines: -1 } },
      { ...good, police: { ...police, pursuit: { ...pursuit, end: pursuit.start + 901 } } },
      { ...good, police: { ...police, pursuit: { ...pursuit, vehicleId: 0.5 } } },
      { ...good, police: { ...police, pursuit: { ...pursuit, siren: true } } },
      { ...good, police: { ...police, lastFine: { ...fine, added: 11 } } },
      { ...good, police: { ...police, lastFine: { ...fine, roadDay: 1 } } },
      { ...good, police: { ...police, lastFine: { tick: 1, roadDay: 2 } } },
      { ...good, police: { ...police, lastFine: { tick: 1, roadDay: 2, added: 10 } } },
      { ...good, police: { ...police, lastFine: { ...fine, shown: 281 } } },
      { ...good, police: { ...police, lastPass: { ...lastPass, shown: 1.5 } } },
      { ...good, police: { ...police, lastPass: { ...lastPass, extra: 1 } } },
      { ...good, police: { ...police, lastPass: undefined } },
      // Spec 036: the stretch and the pass's top and reward, exactly.
      { ...good, police: { ...police, stretch: undefined } },
      { ...good, police: { ...police, stretch: { roadDay: 1, top: 100 } } },
      { ...good, police: { ...police, stretch: { roadDay: 2, top: 281 } } },
      { ...good, police: { ...police, stretch: { roadDay: 2, top: 100, over: true } } },
      { ...good, police: { ...police, stretch: { roadDay: 2 } } },
      { ...good, police: { ...police, lastPass: { ...lastPass, top: 281 } } },
      { ...good, police: { ...police, lastPass: { ...lastPass, reward: 2 } } },
      { ...good, police: { ...police, lastPass: { ...lastPass, reward: -1 } } },
      { ...good, police: { ...police, lastPass: { tick: 1, roadDay: 2, shown: 100 } } },
      { ...good, police: { ...police, officerHit: 1 } },
      { ...good, police: { ...police, officerHit: '2' } },
      // The nitro (spec 033): exactly its fields, at most 2 kept, a nitro at most 180 ticks long.
      { ...good, nitro: undefined },
      { ...good, nitro: { ...(good.nitro as object), count: 3 } },
      { ...good, nitro: { ...(good.nitro as object), extra: 1 } },
      { ...good, nitro: { ...(good.nitro as object), start: 10, end: 191 } },
      { ...good, nitro: { ...(good.nitro as object), start: 10, end: null } },
      { ...good, nitro: { ...(good.nitro as object), lastTaken: 0.5 } },
      { ...good, lastCommand: { ...(good.lastCommand as object), nitro: 1 } },
    ]) {
      expect(isAwayState(bad)).toBe(false);
      expect(parseClient(JSON.stringify({ t: 'away', state: bad }))).toBeNull();
      expect(parseServer(JSON.stringify({ t: 'away', n: 2, state: bad }))).toBeNull();
    }
    expect(isAwayState(good, 8)).toBe(false);
  });

  it('refuses anything malformed or over its limit', () => {
    for (const bad of [
      'not json',
      '[]',
      '["s",1,2,3,4,5,6]',
      `["s",-1,0,0,0,0,0,0${TAIL}`,
      `["s",1,0,0,0,0,151,0${TAIL}`,
      `["s",1,0,0,0,0,0,2${TAIL}`,
      '{"t":"hello","create":true,"nick":"Ana","seat":"short"}',
      '{"t":"hello","create":true,"nick":"Ana","seat":"abcdefghijklmnop","x":1}',
      '{"t":"start","seed":-1,"target":null,"day":null}',
      '{"t":"start","seed":1,"target":151,"day":null}',
      '{"t":"ended","n":1}',
      '{"t":"back","x":1}',
      '{"t":"nope"}',
      `["s",1,${'1'.repeat(90)},0,0,0,0,0]`,
      `{"t":"away","state":{"x":"${'a'.repeat(9000)}"}}`,
      `{"t":"leave"${' '.repeat(300)}}`,
    ]) {
      expect(parseClient(bad), bad.slice(0, 40)).toBeNull();
    }
  });

  it('parses the relay messages a page reads', () => {
    const room = {
      code: 'ABCD',
      phase: 'lobby',
      host: 1,
      seed: null,
      players: [
        {
          n: 1,
          nick: 'Ana',
          name: 'Ana',
          car: 'earlyRiser',
          connected: true,
          away: false,
          racing: false,
          raced: true,
        },
      ],
      race: TABLE,
      open: true,
      rematch: null,
    };
    expect(
      parseServer(JSON.stringify({ t: 'room', room: { ...room, open: 1 }, elapsed: null })),
    ).toBeNull();
    for (const elapsed of [null, 0, 5000]) {
      const message = { t: 'room', room, elapsed };
      expect(parseServer(JSON.stringify(message))).toEqual(message);
    }
    // Spec 049: no countdown, so no negative elapsed and no `countdown` phase.
    for (const elapsed of [-1, -3000, 18_000_001, '5', undefined]) {
      expect(parseServer(JSON.stringify({ t: 'room', room, elapsed }))).toBeNull();
    }
    expect(
      parseServer(
        JSON.stringify({
          t: 'welcome',
          you: 1,
          room,
          elapsed: null,
          race: null,
          away: {},
          last: null,
        }),
      ),
    ).toMatchObject({ t: 'welcome', you: 1 });
    const race = { id: 1, seed: 5, target: null, day: null };
    const welcome = { t: 'welcome', you: 1, room, elapsed: null, race, away: {}, last: null };
    expect(parseServer(JSON.stringify(welcome))).toEqual(welcome);
    // The seat's own last status (spec 047 FR-004) travels as a status's fields; nothing else does.
    const last = {
      tick: 2099,
      distance: 912.4,
      offset: 1.25,
      speed: 39.5,
      heading: 0.0125,
      left: 41,
      crash: false,
      overtakes: 19,
      idle: 23,
      driven: true,
      markDay: 1,
      markDistance: 907.57,
    };
    const withLast = { ...welcome, last } as ServerMessage;
    expect(parseServer(encodeServer(withLast))).toEqual(withLast);
    expect(parseServer(JSON.stringify({ ...welcome, last: undefined }))).toBeNull();
    expect(parseServer(JSON.stringify({ ...welcome, last }))).toBeNull();
    expect(parseServer(JSON.stringify({ ...welcome, last: [2099, 912.4] }))).toBeNull();
    expect(
      parseServer(JSON.stringify({ ...welcome, race: { ...race, id: undefined } })),
    ).toBeNull();
    for (const phase of ['countdown', 'other']) {
      const message = { t: 'room', room: { ...room, phase }, elapsed: 0 };
      expect(parseServer(JSON.stringify(message))).toBeNull();
    }
    expect(
      parseServer(JSON.stringify({ t: 'room', room: { ...room, phase: 'race' }, elapsed: 0 })),
    ).not.toBeNull();
    expect(parseServer('{"t":"start","seed":5,"target":1,"day":null}')).toBeNull();
    // Spec 049: the start has no `in`; one with it (an older relay's) is refused.
    expect(parseServer('{"t":"start","in":3000,"id":2,"seed":5,"target":1,"day":null}')).toBeNull();
    expect(parseServer('{"t":"start","in":0,"id":2,"seed":5,"target":1,"day":null}')).toBeNull();
    expect(parseServer('{"t":"start","id":2,"seed":5,"target":1,"day":null}')).toEqual({
      t: 'start',
      id: 2,
      seed: 5,
      target: 1,
      day: null,
    });
    expect(parseServer('{"t":"error","code":"full"}')).toEqual({ t: 'error', code: 'full' });
    expect(parseServer('{"t":"error","code":"other"}')).toBeNull();
  });

  it('the switch and the sign of life, only in their exact text (spec 015)', () => {
    for (const message of [{ t: 'p' }, { t: 'o', open: true }, { t: 'o', open: false }] as const) {
      expect(parseClient(encodeClient(message))).toEqual(message);
    }
    expect(encodeClient({ t: 'o', open: true })).toBe('["o",1]');
    expect(parseServer(encodeServer({ t: 'p' }))).toEqual({ t: 'p' });
    for (const bad of [
      '[ "p"]',
      '["p"] ',
      '["p",1]',
      '["o", 1]',
      '["o"]',
      '["o",2]',
      '["o",true]',
      '["o",1,1]',
      '{"t":"p"}',
      '{"t":"o","open":true}',
    ]) {
      expect(parseClient(bad), bad).toBeNull();
    }
  });

  it('the quick messages, only in their exact text (spec 015 FR-008)', () => {
    for (const id of [1, 8] as const) {
      expect(parseClient(encodeClient({ t: 'm', id }))).toEqual({ t: 'm', id });
      expect(parseServer(encodeServer({ t: 'm', n: 3, id }))).toEqual({ t: 'm', n: 3, id });
    }
    expect(encodeClient({ t: 'm', id: 3 })).toBe('["m",3]');
    const long = `["m",3${' '.repeat(100)}]`;
    for (const bad of ['0', '9', '1.5', '"1"', '1,1', ' 3', '3 ', '03']) {
      expect(parseClient(`["m",${bad}]`), bad).toBeNull();
      expect(parseServer(`["m",2,${bad}]`), bad).toBeNull();
    }
    for (const bad of ['[ "m",3]', '["m"]', '{"t":"m","id":3}', long]) {
      expect(parseClient(bad), bad).toBeNull();
    }
    expect(parseServer('["m",9,1]')).toBeNull();
  });

  it('admits only the game’s own origin', () => {
    const url = 'https://pr-5-dawn-stint.example.workers.dev/relay/rooms/ABCD';
    expect(originAllowed('https://pr-5-dawn-stint.example.workers.dev', url)).toBe(true);
    expect(originAllowed('https://evil.example', url)).toBe(false);
    expect(originAllowed(null, url)).toBe(false);
  });

  /** Sends `text` 40 times in 0.4 s: how many are kept, and the counts after. */
  function burst(text: string) {
    let rate = NO_MESSAGES;
    let admitted = 0;
    for (let i = 0; i < 40; i++) {
      const result = admit(rate, text, i * 10);
      rate = result.rate;
      if (result.ok) admitted += 1;
    }
    return { admitted, rate };
  }

  it('drops a page’s messages past 30 in a second', () => {
    const back = encodeClient({ t: 'back' });
    const { admitted, rate } = burst(back);
    expect(admitted).toBe(RATE_LIMIT);
    expect(admit(rate, back, 1500).ok).toBe(true);
  });

  it('keeps an end behind a burst of statuses, as after a network stall', () => {
    const status = { ...STATUS, tick: 10_790, distance: 6000, markDay: 1, markDistance: 6000 };
    const { admitted, rate } = burst(encodeClient({ t: 's', status: { ...status, crash: false } }));
    expect(admitted).toBe(RATE_LIMIT);
    const end = { kind: 'out', tick: 10_800, day: 1, distance: 6000, overtakes: 5 } as const;
    expect(admit(rate, encodeClient({ t: 'e', n: 2, end }), 400).ok).toBe(true);
  });

  it('a burst of any kind leaves the others through (spec 015 research R7)', () => {
    const texts = {
      statuses: encodeClient({ t: 's', status: STATUS }),
      others: '{"t":"back"}',
      switches: '["o",1]',
      signs: '["p"]',
      quick: '["m",3]',
    };
    for (const [kind, text] of Object.entries(texts)) {
      const { admitted, rate } = burst(text);
      expect(admitted, kind).toBe(kind === 'statuses' || kind === 'others' ? RATE_LIMIT : 5);
      for (const other of Object.values(texts)) {
        expect(admit(rate, other, 400).ok, `${other} after ${kind}`).toBe(other !== text);
      }
    }
  });
});
