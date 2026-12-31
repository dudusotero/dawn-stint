import { describe, expect, it } from 'vitest';
import {
  buttonPose,
  HIGHLIGHT_CLEAR_PX,
  highlightRise,
  highlightShare,
  menuLeaving,
  type ButtonTimes,
} from '../../src/ui/menu-anim';
import { buttonsOf } from '../../src/ui/screens';

const base: ButtonTimes = {
  index: 0,
  sinceOpenMs: 5000,
  sinceHighlightMs: null,
  sincePressMs: null,
  leavingMs: null,
  reducedMotion: false,
};

describe('buttonPose', () => {
  it('settles every button of both menu screens within 1000 ms of the open', () => {
    for (const screen of ['title', 'options'] as const) {
      // The options with touch and the full-screen button have the most: eight.
      buttonsOf(screen, true, false, false, false, true).forEach((_, index) => {
        const early = buttonPose({ ...base, index, sinceOpenMs: 0 });
        expect(early.settled).toBe(false);
        expect(early.opacity).toBe(0);
        const pose = buttonPose({ ...base, index, sinceOpenMs: 1000 });
        expect(pose, `${screen} ${index}`).toEqual({
          opacity: 1,
          liftPx: 0,
          tiltDeg: 0,
          scale: 1,
          brightness: 1,
          settled: true,
        });
      });
    }
  });

  it('reaches the highlight and the press end poses within 300 ms', () => {
    const highlighted = buttonPose({ ...base, sinceHighlightMs: 300 });
    expect(highlighted.settled).toBe(true);
    expect(highlighted.liftPx).toBeGreaterThan(0);
    expect(highlighted.tiltDeg).toBeLessThan(0);
    expect(highlighted.brightness).toBeGreaterThan(1);
    expect(buttonPose({ ...base, sinceHighlightMs: 10_000 })).toEqual(highlighted);
    expect(buttonPose({ ...base, sinceHighlightMs: 50 }).settled).toBe(false);

    const midPress = buttonPose({ ...base, sincePressMs: 60 });
    expect(midPress.settled).toBe(false);
    expect(midPress.scale).toBeLessThan(1);
    const pressed = buttonPose({ ...base, sincePressMs: 300 });
    expect(pressed.settled).toBe(true);
    expect(pressed).toEqual(buttonPose({ ...base, sincePressMs: 10_000 }));
    expect(pressed.scale).toBe(1);
  });

  it('keeps lift 0, tilt 0 and scale 1 at every time with reduced motion', () => {
    for (let ms = 0; ms <= 1500; ms += 10) {
      for (const pose of [
        buttonPose({ ...base, index: 2, sinceOpenMs: ms, reducedMotion: true }),
        buttonPose({ ...base, sinceHighlightMs: ms, reducedMotion: true }),
        buttonPose({ ...base, sincePressMs: ms, reducedMotion: true }),
        buttonPose({ ...base, leavingMs: ms, reducedMotion: true }),
      ]) {
        expect(pose.liftPx).toBe(0);
        expect(pose.tiltDeg).toBe(0);
        expect(pose.scale).toBe(1);
      }
    }
  });
});

describe('highlightRise', () => {
  it('bounds how far a settled highlighted button reaches above its settled rect', () => {
    const pose = buttonPose({ ...base, sinceHighlightMs: 1000 });
    expect(pose.settled).toBe(true);
    for (const width of [120, 300]) {
      const height = 48;
      const t = (pose.tiltDeg * Math.PI) / 180;
      // The top corners turned about the centre, then lifted.
      const rise = Math.max(
        ...[-1, 1].map(
          (side) =>
            pose.liftPx +
            side * (width / 2) * Math.sin(t) +
            (height / 2) * Math.cos(t) -
            height / 2,
        ),
      );
      expect(highlightRise(width), `${width}`).toBeGreaterThanOrEqual(rise - 1e-9);
      expect(highlightRise(width)).toBeLessThan(rise + 0.5);
    }
  });
});

describe('highlightShare', () => {
  const lit = (share?: number) =>
    buttonPose({ ...base, sinceHighlightMs: 1000, ...(share && { highlightShare: share }) });

  it('leaves the whole lift and tilt to a button with the room for them (spec 046 FR-002)', () => {
    for (const [width, room] of [
      [60, 12],
      [150, 12],
      // The pause's rows are further apart.
      [300, 16],
      [360, 24],
      [360, Number.POSITIVE_INFINITY],
    ] as const)
      expect(highlightShare(width, room), `${width} px, ${room} px`).toBe(1);
    expect(lit(1)).toEqual(lit());
    expect([lit().liftPx, lit().tiltDeg]).toEqual([6, -3]);
  });

  it('lifts and tilts a wide button by the same share, and brightens it as much', () => {
    for (const width of [174, 222, 272, 321, 360]) {
      const share = highlightShare(width, 12);
      expect(share).toBeLessThan(1);
      expect(share, 'still seen lifted and tilted').toBeGreaterThan(0.6);
      expect(highlightRise(width, share)).toBeLessThanOrEqual(12 - HIGHLIGHT_CLEAR_PX);
      expect(highlightRise(width, share)).toBeCloseTo(12 - HIGHLIGHT_CLEAR_PX, 1);
      const pose = lit(share);
      expect(pose.liftPx).toBeCloseTo(share * 6);
      expect(pose.tiltDeg).toBeCloseTo(share * -3);
      expect(pose.brightness).toBe(lit().brightness);
    }
    expect(lit(highlightShare(360, 12)).liftPx).toBeCloseTo(3.9, 1);
    expect(lit(highlightShare(360, 12)).tiltDeg).toBeCloseTo(-1.9, 1);
  });

  it('never passes its share while the highlight comes on', () => {
    const share = highlightShare(360, 12);
    for (let ms = 0; ms <= 300; ms += 5) {
      const pose = buttonPose({ ...base, sinceHighlightMs: ms, highlightShare: share });
      expect(pose.liftPx).toBeLessThanOrEqual(6 * share);
      expect(pose.tiltDeg).toBeGreaterThanOrEqual(-3 * share);
    }
  });
});

describe('a leaving menu (spec 051, issue #212 point 1)', () => {
  it('leaves while the race or the online screen is on top and a menu screen is still drawn', () => {
    expect(menuLeaving('online', 'result')).toBe(true);
    expect(menuLeaving('race', 'title')).toBe(true);
    // Gone: the next screen's state is taken at once.
    expect(menuLeaving('online', null)).toBe(false);
    // A menu screen on top never leaves.
    expect(menuLeaving('result', 'result')).toBe(false);
    expect(menuLeaving('title', 'result')).toBe(false);
  });
});
