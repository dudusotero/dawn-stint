import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SOUNDS } from '../../src/assets/manifest';
import { createAudio, MUSIC_DUCKED } from '../../src/audio/audio';
import { START_AHEAD_S } from '../../src/audio/engine-voice';
import { FakeContext, type FakeNode } from './fake-audio';

/** The car screen's sounds on the stand-in, with no theme; `later` takes the preparation's steps. */
function carScreen(later: (task: () => void) => void = (task) => task()) {
  const audio = createAudio({
    volume: 100,
    muted: false,
    engine: 'engine.four',
    later,
    sounds: { ...SOUNDS, 'sound.theme': { kind: 'audio', url: null } },
  });
  audio.unlock();
  const context = FakeContext.all.at(-1)!;
  let frames = 0;
  return {
    audio,
    context,
    preview: () => audio.state().preview,
    /** The sources that were not told to stop. */
    playing: () => context.sources.filter((s) => s.started > 0 && !s.stopped).length,
    /** The nodes that lead to the output. */
    connected: () => {
      const nodes = new Set<FakeNode>([context.destination]);
      for (const node of nodes) for (const input of node.inputs) nodes.add(input);
      return nodes.size;
    },
    /** Frames for `seconds`, calling `each` after every one. */
    run(seconds: number, each: () => void = () => {}) {
      const until = frames + Math.round(seconds * 60);
      while (frames < until) {
        frames += 1;
        context.advance(frames / 60, [], () => {});
        audio.previewFrame();
        each();
      }
    },
  };
}

describe('the engine heard on the car screen (spec 022 FR-003)', () => {
  beforeEach(() => {
    FakeContext.all = [];
    vi.stubGlobal('AudioContext', FakeContext);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('pulls away from rest through three changes up to top speed and fades, in 5 s (US1-1)', () => {
    const { audio, preview, playing, run } = carScreen();
    expect(audio.state()).toMatchObject({ preview: null, musicLevel: 1 });
    audio.previewEngine('engine.eight');
    // The loops start together a little later, and nothing is heard until then.
    expect(preview()).toMatchObject({ seconds: 0, level: 0, playing: false });
    run(START_AHEAD_S);
    expect(preview()).toMatchObject({ engine: 'engine.eight', gear: 1, revs: 700, playing: true });
    expect(preview()!.seconds).toBeLessThan(0.01);
    expect(audio.state().musicLevel).toBe(MUSIC_DUCKED);
    const gears = [1];
    let last = preview()!;
    let top = 0;
    run(5.5, () => {
      const now = preview();
      if (!now) return;
      if (now.gear !== gears.at(-1)) gears.push(now.gear);
      if (now.seconds <= 4.5) top = now.level;
      last = now;
    });
    expect(gears).toEqual([1, 2, 3, 4]);
    expect(Math.abs(last.revs / 3360 - 1)).toBeLessThan(0.02);
    expect(last.seconds).toBeGreaterThan(4.9);
    expect(last.level).toBeLessThan(0.1 * top);
    expect(audio.state()).toMatchObject({ preview: null, musicLevel: 1 });
    expect(playing()).toBe(0);
  });

  it('a step ends the engine before, so one sounds at a time (US1-2)', () => {
    const { audio, preview, playing, run } = carScreen();
    audio.previewEngine('engine.four');
    const one = playing();
    run(1);
    audio.previewEngine('engine.eight');
    audio.previewEngine('engine.six');
    expect(playing()).toBe(one);
    expect(preview()).toMatchObject({ engine: 'engine.six', gear: 1, seconds: 0 });
    expect(audio.state().musicLevel).toBe(MUSIC_DUCKED);
  });

  it('leaves nothing connected of the engines that ended, step after step (US1-2)', () => {
    const { audio, connected, run } = carScreen();
    const before = connected();
    audio.previewEngine('engine.four');
    const one = connected();
    expect(one).toBeGreaterThan(before);
    for (const engine of ['engine.eight', 'engine.six', 'engine.four', 'engine.eight'] as const) {
      audio.previewEngine(engine);
      run(0.4);
      expect(connected()).toBe(one);
    }
    run(6);
    expect(connected()).toBe(before);
  });

  it.each(['stopPreview', 'suspendForHidden'] as const)(
    '%s ends it, and it does not start again by itself (US1-3)',
    (end) => {
      const { audio, playing, run } = carScreen();
      audio.previewEngine('engine.six');
      run(1);
      audio[end]();
      expect(playing()).toBe(0);
      audio.unlock();
      run(1);
      expect(audio.state()).toMatchObject({ preview: null, musicLevel: 1 });
    },
  );

  it('goes on in silence under the mute', () => {
    const { audio, preview } = carScreen();
    audio.setMuted(true);
    audio.previewEngine('engine.four');
    expect(preview()).toMatchObject({ engine: 'engine.four', playing: false, level: 0 });
  });

  it('prepares the loops that fit in one task together, so a slow picture does not delay it', () => {
    vi.spyOn(performance, 'now').mockReturnValue(0);
    const tasks: (() => void)[] = [];
    const { audio, preview } = carScreen((task) => tasks.push(task));
    audio.previewEngine('engine.eight');
    tasks.shift()!();
    expect(tasks).toHaveLength(0);
    expect(preview()!.engine).toBe('engine.eight');
  });

  it('gives way after a long loop, prepares once, and the last one asked for sounds', () => {
    // Every look at the clock is a second after the one before: one loop fills a task.
    let now = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => (now += 1000));
    const tasks: (() => void)[] = [];
    const { audio, context, preview } = carScreen((task) => tasks.push(task));
    const work = () => {
      let steps = 0;
      for (; tasks.length > 0; steps += 1) tasks.shift()!();
      return steps;
    };
    expect(tasks).toHaveLength(0);
    audio.previewEngine('engine.eight');
    tasks.shift()!();
    expect(preview()).toBeNull();
    audio.previewEngine('engine.six');
    expect(work()).toBeGreaterThanOrEqual(8);
    expect(preview()!.engine).toBe('engine.six');
    audio.previewEngine('engine.eight');
    expect(work()).toBeGreaterThanOrEqual(7);
    expect(preview()!.engine).toBe('engine.eight');
    const buffers = context.buffers.length;
    audio.previewEngine('engine.six');
    expect([tasks.length, preview()!.engine]).toEqual([0, 'engine.six']);
    expect(context.buffers).toHaveLength(buffers);
    // Asked for and left before it was ready: never heard.
    audio.previewEngine('engine.four');
    audio.stopPreview();
    work();
    expect(preview()).toBeNull();
  });
});
