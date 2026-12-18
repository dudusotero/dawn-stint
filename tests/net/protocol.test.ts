import { describe, expect, it } from 'vitest';
import { createRace } from '../../src/core/race';
import {
  MAX_AWAY_TICK,
  RATE_LIMIT,
  STATUS_LIMIT,
  admit,
  byteLength,
  encodeClient,
  encodeServer,
  isAwayState,
  originAllowed,
  parseClient,
  parseServer,
  type Status,
} from '../../src/net/protocol';

const STATUS: Status = {
  tick: 123_456,
  distance: 98_765.4321,
  offset: -3.456,
  speed: 39.999,
  heading: -0.123456,
  left: 150,
  crash: true,
};

describe('messages (spec 013 FR-004, FR-008, SC-001)', () => {
  it('a status round-trips within 100 bytes', () => {
    const text = encodeClient({ t: 's', status: STATUS });
    expect(byteLength(text)).toBeLessThanOrEqual(STATUS_LIMIT);
    const parsed = parseClient(text);
    expect(parsed).toEqual({
      t: 's',
      status: { ...STATUS, distance: 98_765.43, offset: -3.46, speed: 40, heading: -0.1235 },
    });
    const forwarded = encodeServer({ t: 's', n: 3, status: STATUS });
    expect(parseServer(forwarded)).toMatchObject({ t: 's', n: 3 });
  });

  it('parses every page message exactly', () => {
    const seat = 'abcdefghijklmnop';
    expect(parseClient(`{"t":"hello","create":true,"nick":"Ana","seat":"${seat}"}`)).toEqual({
      t: 'hello',
      create: true,
      nick: 'Ana',
      seat,
    });
    expect(parseClient('{"t":"start","seed":7,"target":null,"day":2}')).toEqual({
      t: 'start',
      seed: 7,
      target: null,
      day: 2,
    });
    expect(parseClient('{"t":"back"}')).toEqual({ t: 'back' });
    expect(parseClient('{"t":"leave"}')).toEqual({ t: 'leave' });
    expect(parseClient('{"t":"ended","n":4}')).toEqual({ t: 'ended', n: 4 });
    const state = createRace(7);
    expect(parseClient(JSON.stringify({ t: 'away', state }))).toEqual({ t: 'away', state });
  });

  it('refuses an away state the rules cannot step, or of another race', () => {
    const good = JSON.parse(JSON.stringify(createRace(7))) as Record<string, unknown>;
    expect(isAwayState(good, 7)).toBe(true);
    const car = good.car as Record<string, unknown>;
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
      '["s",-1,0,0,0,0,0,0]',
      '["s",1,0,0,0,0,151,0]',
      '["s",1,0,0,0,0,0,2]',
      '{"t":"hello","create":true,"nick":"Ana","seat":"short"}',
      '{"t":"hello","create":true,"nick":"Ana","seat":"abcdefghijklmnop","x":1}',
      '{"t":"start","seed":-1,"target":null,"day":null}',
      '{"t":"start","seed":1,"target":151,"day":null}',
      '{"t":"ended","n":9}',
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
      players: [{ n: 1, nick: 'Ana', connected: true, away: false, racing: false }],
    };
    expect(parseServer(JSON.stringify({ t: 'room', room }))).toEqual({ t: 'room', room });
    expect(
      parseServer(
        JSON.stringify({ t: 'welcome', you: 1, room, elapsed: null, race: null, away: {} }),
      ),
    ).toMatchObject({ t: 'welcome', you: 1 });
    expect(parseServer('{"t":"start","in":3000,"seed":5,"target":1,"day":null}')).toEqual({
      t: 'start',
      in: 3000,
      seed: 5,
      target: 1,
      day: null,
    });
    expect(parseServer('{"t":"error","code":"full"}')).toEqual({ t: 'error', code: 'full' });
    expect(parseServer('{"t":"error","code":"other"}')).toBeNull();
  });

  it('admits only the game’s own origin', () => {
    const url = 'https://pr-5-dawn-stint.example.workers.dev/relay/rooms/ABCD';
    expect(originAllowed('https://pr-5-dawn-stint.example.workers.dev', url)).toBe(true);
    expect(originAllowed('https://evil.example', url)).toBe(false);
    expect(originAllowed(null, url)).toBe(false);
  });

  it('drops a page’s messages past 30 in a second', () => {
    let times: number[] = [];
    let admitted = 0;
    for (let i = 0; i < 40; i++) {
      const result = admit(times, i * 10);
      times = result.times;
      if (result.ok) admitted += 1;
    }
    expect(admitted).toBe(RATE_LIMIT);
    expect(admit(times, 1500).ok).toBe(true);
  });
});
