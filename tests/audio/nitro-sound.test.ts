/**
 * The nitro's sound (spec 033 FR-005): the owner's recipe A on issue #144, its shape and level,
 * and its play in the race: from a press, faded over 0.25 s by an early end, after the volume.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SOUNDS } from '../../src/assets/manifest';
import { createAudio } from '../../src/audio/audio';
import { NITRO_LEVEL, NITRO_RATE, NITRO_SECONDS, renderNitro } from '../../src/audio/nitro-sound';
import { createRace, stepRace, type InputCommand, type RaceState } from '../../src/core/race';
import { createRoadPath } from '../../src/core/road-path';
import { FakeContext, type FakeGain } from './fake-audio';

const rms = (s: Float32Array, from: number, to: number) => {
  let sum = 0;
  for (let i = from; i < to; i++) sum += s[i]! * s[i]!;
  return Math.sqrt(sum / (to - from));
};

describe('the nitro sound, recipe A', () => {
  const samples = renderNitro();

  it('lasts 4 s, peaks at 0.8 and holds at the recipe’s loudness, then sighs away', () => {
    expect(samples.length).toBe(NITRO_SECONDS * NITRO_RATE);
    expect(samples.reduce((m, v) => Math.max(m, Math.abs(v)), 0)).toBeCloseTo(0.8, 6);
    expect(rms(samples, 1.2 * NITRO_RATE, 2.8 * NITRO_RATE)).toBeCloseTo(0.232, 2);
    expect(rms(samples, 3.95 * NITRO_RATE, 4 * NITRO_RATE)).toBeLessThan(0.01);
    expect(renderNitro()).toEqual(samples);
  });
});

beforeEach(() => {
  FakeContext.all = [];
  vi.stubGlobal('AudioContext', FakeContext);
});
afterEach(() => vi.unstubAllGlobals());

describe('the nitro sound in the race', () => {
  it('starts at a press at its level and fades on the brake’s early end', () => {
    const audio = createAudio({
      volume: 100,
      muted: false,
      engine: 'engine.four',
      later: (task) => task(),
      sounds: { ...SOUNDS, 'sound.theme': { kind: 'audio', url: null } },
    });
    const seed = 4;
    const path = createRoadPath(seed);
    let race: RaceState = createRace(seed, { path, target: 3 });
    audio.unlock();
    const step = (command: InputCommand) => {
      const before = race;
      race = stepRace(race, command, path);
      audio.raceTick(before, race);
      audio.raceBegin(race);
      audio.raceFrame(0);
    };
    // A press during spec 049's count (the steps to ticks 1 to 180) does nothing: press after it.
    while (race.tick < 180) step({ steer: 0, brake: false });
    expect(audio.state().race?.nitro.playing).toBe(false);
    step({ steer: 0, brake: false, nitro: true });
    const context = FakeContext.all[0]!;
    const shot = context.sources.at(-1)!;
    const gain = shot.target as FakeGain;
    expect(shot.loop).toBe(false);
    expect(shot.buffer!.length).toBe(NITRO_SECONDS * NITRO_RATE);
    expect(gain.gain.value).toBe(NITRO_LEVEL);
    expect(audio.state().race?.nitro).toEqual({ playing: true, level: NITRO_LEVEL });
    step({ steer: 0, brake: true });
    expect(race.nitro?.end).toBe(race.tick);
    expect(shot.stopped).toBe(true);
    expect(gain.gain.value).toBe(0);
    expect(audio.state().race?.nitro.playing).toBe(false);
  });
});
