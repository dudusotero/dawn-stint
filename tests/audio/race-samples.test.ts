/** The race's sounds rendered ahead of the first race, so that Play never waits for them. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SOUNDS } from '../../src/assets/manifest';
import { createAudio } from '../../src/audio/audio';
import { renderCloseStep } from '../../src/audio/close-sound';
import { characterOf } from '../../src/audio/engine-drive';
import { renderEngine } from '../../src/audio/engine-sound';
import { renderNitro } from '../../src/audio/nitro-sound';
import { SAMPLE_KEYS, createRaceSamples } from '../../src/audio/race-samples';
import { renderSound } from '../../src/audio/synth';
import { createRace } from '../../src/core/race';
import { FakeContext } from './fake-audio';

/** A page whose tasks run one at a time, by hand. */
function handedTasks() {
  const tasks: (() => void)[] = [];
  return {
    later: (task: () => void) => void tasks.push(task),
    waiting: () => tasks.length,
    run(times = Number.POSITIVE_INFINITY) {
      let n = 0;
      for (; n < times && tasks.length > 0; n++) tasks.shift()!();
      return n;
    },
  };
}

describe("the race's samples", () => {
  it("renders nothing before it is asked, then one sound per task, then the engine's loops", () => {
    const page = handedTasks();
    const samples = createRaceSamples(page.later);
    expect(page.waiting()).toBe(0);
    samples.ahead('engine.four');
    // Each sound a task, each of the engine's eight loops one, and its flutter with the last.
    expect(page.run()).toBe(SAMPLE_KEYS.length + 9);
    expect(page.waiting()).toBe(0);
  });

  it('hands over the same samples ahead and on demand, once', () => {
    const page = handedTasks();
    const ahead = createRaceSamples(page.later);
    ahead.ahead('engine.four');
    page.run();
    const demand = createRaceSamples(page.later);
    for (const key of SAMPLE_KEYS) expect(ahead.take(key)).toEqual(demand.take(key));
    expect(demand.take('nitro').samples).toEqual(renderNitro());
    expect(demand.take('sound.wind').samples).toEqual(renderSound('sound.wind'));
    expect(demand.take(7).samples).toEqual(renderCloseStep(7));
  });

  it('skips what a race took meanwhile', () => {
    const page = handedTasks();
    const samples = createRaceSamples(page.later);
    samples.ahead('engine.four');
    page.run(3);
    for (const key of SAMPLE_KEYS) samples.take(key);
    expect(page.run()).toBe(9);
  });

  it("hands over the engine's loops as far as they went, to the engine asked for only", () => {
    const page = handedTasks();
    const samples = createRaceSamples(page.later);
    samples.ahead('engine.four');
    page.run(SAMPLE_KEYS.length + 4);
    expect(samples.takeEngine('engine.eight')).toBeNull();
    const steps = samples.takeEngine('engine.four')!;
    let left = 0;
    let step = steps.next();
    while (!step.done) {
      left += 1;
      step = steps.next();
    }
    expect(left).toBe(4);
    expect(step.value).toEqual(renderEngine(characterOf('engine.four')));
    expect(samples.takeEngine('engine.four')).toBeNull();
    // The task that was waiting finds nothing left.
    expect(page.run()).toBe(1);
  });

  it('hands over loops that are all ready', () => {
    const page = handedTasks();
    const samples = createRaceSamples(page.later);
    samples.ahead('engine.four');
    page.run();
    const steps = samples.takeEngine('engine.four')!;
    let step = steps.next();
    while (!step.done) step = steps.next();
    expect(step.value).toEqual(renderEngine(characterOf('engine.four')));
  });
});

describe('the first race after them', () => {
  beforeEach(() => {
    FakeContext.all.length = 0;
    vi.stubGlobal('AudioContext', FakeContext);
  });
  afterEach(() => vi.unstubAllGlobals());

  const openPage = (later: (task: () => void) => void) =>
    createAudio({
      volume: 100,
      muted: false,
      engine: 'engine.four',
      later,
      sounds: { ...SOUNDS, 'sound.theme': { kind: 'audio', url: null } },
    });

  it('has the same buffers with and without them, and the page creates none before a press', () => {
    const race = createRace(1);
    const lengths = [true, false].map((ahead) => {
      const page = handedTasks();
      const audio = openPage(page.later);
      if (ahead) audio.renderAhead();
      page.run();
      expect(FakeContext.all).toHaveLength(ahead ? 0 : 1);
      audio.unlock();
      audio.racePrepare();
      page.run();
      audio.raceBegin(race);
      return FakeContext.all.at(-1)!.buffers.map((b) => [b.length, b.sampleRate]);
    });
    expect(lengths[0]!.length).toBeGreaterThan(SAMPLE_KEYS.length);
    expect(lengths[0]).toEqual(lengths[1]);
  });

  it('renders nothing where the browser has no Web Audio', () => {
    vi.stubGlobal('AudioContext', undefined);
    const page = handedTasks();
    openPage(page.later).renderAhead();
    expect(page.waiting()).toBe(0);
  });
});
