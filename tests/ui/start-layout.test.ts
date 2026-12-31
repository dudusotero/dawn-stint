/**
 * Spec 049 SC-005 (FR-008, research R9 and R10): the count, the goal and a tip of every kind and
 * form placed together at the nine sizes, touch off and on with the brake on each side, both
 * languages, with the sun and the moon where they stand through the day: each inside the safe area,
 * 4 px clear of each other, the road ahead, the car's sweep, the scoreboard, every touch button, the
 * horizon line and the discs, and at least its size class's least size. The road ahead, the
 * horizon, the sweep and the board are measured on the production build
 * (`tests/ui/fixtures/online-lines-screens.json`, spec 047); the rest comes from the pure layouts.
 */
import { describe, expect, it } from 'vitest';
import { backdropLayout } from '../../src/render/backdrop-layout';
import { skyAt } from '../../src/render/day-sky';
import type { Rect } from '../../src/ui/menu-layout';
import { nearDisc } from '../../src/ui/radar-sign-layout';
import {
  SPOT_CLEAR_PX,
  menuButtonLayout,
  quickButtonLayout,
  raceMenuLayout,
} from '../../src/ui/online-layout';
import {
  CLASS_SIZES,
  GOAL_EMS,
  NUMBER_EMS,
  TOP_GAP_PX,
  displayBox,
  goalOnPath,
  sizeClass,
  startLayout,
  type StartArea,
  type StartLayout,
} from '../../src/ui/start-layout';
import { LANGUAGES } from '../../src/ui/text';
import { tipBox, tipContent, type TipForm, type TipId } from '../../src/ui/tips';
import { brakeRect, nitroRect, plainArea, type Box } from '../../src/ui/touch-layout';
import screens from './fixtures/online-lines-screens.json';

type Screen = (typeof screens)['1280x720'];
/** Spec 047's and spec 049's nine sizes (spec 050 added 740 × 280 and 640 × 280 to the fixture). */
const SIZES = Object.keys(screens).filter((size) => size !== '740x280' && size !== '640x280');
const MODES = ['keys', 'touch-left', 'touch-right'] as const;
type Mode = (typeof MODES)[number];
const TIPS: readonly TipId[] = ['steer', 'brake', 'nitro', 'quick'];
/**
 * The tips the rules can show during the count (ticks 0 to 239): steering, and braking once steering
 * is done. The nitro tip needs 5 overtakes made, which no car makes in 4 s from the clear start
 * (spec 005 FR-002: nothing within 50 m ahead), and the quick messages tip needs the nitro's done.
 */
const COUNT_TIPS: readonly TipId[] = ['steer', 'brake'];
/** The count's seconds (ticks 0 to 240), whose discs `main.ts` keeps clear of all at once. */
const COUNT_SECONDS = [0, 1, 2, 3, 4];
/** The day's seconds sampled for a tip alone: sunrise, the morning, noon, the afternoon, dusk and the night. */
const SECONDS = [0, 20, 45, 70, 95, 115, 135, 150, 165];

const toRect = (b: Box): Rect => ({
  x: b.left,
  y: b.top,
  width: b.right - b.left,
  height: b.bottom - b.top,
});
const near = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width + SPOT_CLEAR_PX &&
  b.x < a.x + a.width + SPOT_CLEAR_PX &&
  a.y < b.y + b.height + SPOT_CLEAR_PX &&
  b.y < a.y + a.height + SPOT_CLEAR_PX;

/** The race's screen at a size, as `main.ts` lays it out, with the discs at each of `seconds`. */
function areaAt(size: string, mode: Mode, seconds: number | readonly number[]): StartArea {
  const screen = (screens as Record<string, Screen>)[size]!;
  const [w, h] = size.split('x').map(Number) as [number, number];
  const board = toRect((screen.boards as Record<string, Box>)[mode]!);
  const sweep = toRect(screen.sweep);
  const road = screen.road.map(([top, height, left, right]) => ({
    x: left!,
    y: top!,
    width: right! - left!,
    height: height!,
  }));
  const avoid: Rect[] = [...road, board, sweep];
  if (mode !== 'keys') {
    const area = plainArea(w, h, screen.horizon, mode === 'touch-left' ? 'left' : 'right');
    const brake = brakeRect(area);
    const nitro = nitroRect(area);
    const panel = raceMenuLayout(area, []).panel;
    const quick = quickButtonLayout(area, [sweep, board, brake, nitro, panel]);
    const menu = menuButtonLayout(area, quick, [brake, panel, sweep, board]);
    avoid.push(brake, nitro, quick, menu);
  }
  const discs = (typeof seconds === 'number' ? [seconds] : seconds)
    .map((at) => backdropLayout(screen.horizon / h, w / h, skyAt(at)))
    .flatMap((layout) => [layout.sun, layout.moon])
    .filter((d) => d.visible)
    .map((d) => ({ x: d.x * w, y: d.y * h, r: d.radius * h }));
  return {
    viewport: { width: w, height: h },
    safe: { left: 0, top: 0, right: w, bottom: h },
    horizonY: screen.horizon,
    discs,
    avoid,
    upper: sweep.y,
    into: numberIn(board),
  };
}

function expectPlaced(layout: StartLayout, area: StartArea, count: boolean, what = ''): void {
  const cls = CLASS_SIZES[sizeClass(area.viewport)];
  const placed: Rect[] = [];
  if (count) {
    expect(layout.count).not.toBeNull();
    expect(layout.goal).not.toBeNull();
    expect(layout.numberPx).toBeGreaterThanOrEqual(cls.number.min);
    expect(layout.goalPx).toBeGreaterThanOrEqual(cls.goal.min);
    expect(layout.count!.width).toBeGreaterThanOrEqual(
      displayBox(NUMBER_EMS, layout.numberPx).width,
    );
    expect(layout.goal!.width).toBeGreaterThanOrEqual(displayBox(GOAL_EMS, layout.goalPx).width);
    placed.push(layout.count!, layout.goal!);
  }
  expect(layout.tipWaits, what).toBe(false);
  expect(layout.tip).not.toBeNull();
  expect(layout.tipPx).toBeGreaterThanOrEqual(cls.tip.min);
  expect(layout.capPx).toBeGreaterThanOrEqual(28);
  placed.push(layout.tip!);
  const horizon = { x: 0, y: area.horizonY, width: area.viewport.width, height: 0 };
  for (const [i, rect] of placed.entries()) {
    expect(rect.x).toBeGreaterThanOrEqual(area.safe.left);
    expect(rect.y).toBeGreaterThanOrEqual(area.safe.top);
    expect(rect.x + rect.width).toBeLessThanOrEqual(area.safe.right);
    expect(rect.y + rect.height).toBeLessThanOrEqual(area.safe.bottom);
    for (const other of [...area.avoid, horizon]) {
      expect(near(rect, other), `${JSON.stringify(rect)} near ${JSON.stringify(other)}`).toBe(
        false,
      );
    }
    for (const disc of area.discs) expect(nearDisc(rect, disc), JSON.stringify(disc)).toBe(false);
    for (const other of placed.slice(i + 1)) expect(near(rect, other)).toBe(false);
  }
}

/**
 * The scoreboard's number as `scoreboard-dom.ts` draws it (36 px, centred in the board's number row
 * under the day, the bar and the label): near enough for the goal's way into it.
 */
const numberIn = (board: Rect): Rect => ({
  x: board.x + board.width / 2 - 20,
  y: board.y + 48,
  width: 40,
  height: 44,
});

const CASES = SIZES.flatMap((size) => MODES.map((mode) => ({ size, mode })));

describe('the count, the goal and the tips placed together (spec 049 SC-005)', () => {
  it('gives each size its class (the owner-side correction of 2026-12-31)', () => {
    expect(SIZES.map((size) => sizeClass(areaAt(size, 'keys', 0).viewport))).toEqual([
      'computer',
      'sideways',
      'sideways',
      'sideways',
      'upright',
      'upright',
      'upright',
      'upright',
      'upright',
    ]);
    expect(CLASS_SIZES.computer.number.min).toBe(120);
    expect(CLASS_SIZES.upright.goal.min).toBe(28);
    expect(CLASS_SIZES.sideways.tip.min).toBe(18);
  });

  it.each(CASES)(
    'finds a clear place for the count, the goal and every tip at $size, $mode',
    ({ size, mode }) => {
      const form: TipForm = mode === 'keys' ? 'keys' : 'touch';
      const side = mode === 'touch-left' ? 'left' : 'right';
      const counting = areaAt(size, mode, COUNT_SECONDS);
      for (const language of LANGUAGES) {
        for (const id of TIPS) {
          const content = tipContent(id, form, language, side);
          const tip = { id, form, keys: content.keys };
          // The count's frames (each mark, "Go!" at its widest, the goal shown and shrinking): one layout.
          const joint = COUNT_TIPS.includes(id)
            ? startLayout(counting, { count: true, tip })
            : null;
          if (joint !== null) {
            expectPlaced(joint, counting, true, `${language} ${id} with the count`);
            // The check takes the tip's own box.
            expect(tipBox(id, form, content, joint.tipPx, joint.tipShape)!.width).toBe(
              joint.tip!.width,
            );
          }
          // The tip alone after the count, kept where it stood, or placed afresh, through the day.
          for (const seconds of SECONDS) {
            const area = areaAt(size, mode, seconds);
            const what = `${language} ${id} alone at ${seconds} s`;
            expectPlaced(
              startLayout(area, { count: false, tip }, joint?.tip ?? null),
              area,
              false,
              what,
            );
            expectPlaced(startLayout(area, { count: false, tip }), area, false, what);
          }
        }
      }
    },
  );

  it("puts the tip in the sky and the count and the goal on the board's side at 1280 × 720", () => {
    const screen = screens['1280x720'];
    const road = screen.road.map(([top, height, left, right]) => ({
      x: left!,
      y: top!,
      width: right! - left!,
      height: height!,
    }));
    const sweep = toRect(screen.sweep);
    for (const mode of MODES) {
      const form: TipForm = mode === 'keys' ? 'keys' : 'touch';
      const side = mode === 'touch-left' ? 'left' : 'right';
      const area = areaAt('1280x720', mode, COUNT_SECONDS);
      const board = toRect((screen.boards as Record<string, Box>)[mode]!);
      const left = board.x < 640;
      for (const language of LANGUAGES) {
        for (const id of COUNT_TIPS) {
          const tip = { id, form, keys: tipContent(id, form, language, side).keys };
          const layout = startLayout(area, { count: true, tip });
          const what = `${mode} ${language} ${id}`;
          // (a) The tip alone in the sky, centred at the top, where it stays after the count.
          const t = layout.tip!;
          expect(Math.abs(t.x + t.width / 2 - 640), what).toBeLessThanOrEqual(4);
          expect(t.y + t.height, what).toBeLessThan(area.horizonY);
          expect(startLayout(area, { count: false, tip }, t).tip, what).toEqual(t);
          // The number over the goal, on the board's side.
          const count = layout.count!;
          const goal = layout.goal!;
          expect(count.y + count.height, what).toBeLessThanOrEqual(goal.y);
          expect(goal.x + goal.width / 2 < 640, what).toBe(left);
          expect(count.x + count.width / 2 < 640, what).toBe(left);
          expect(layout.goalPx, what).toBeGreaterThanOrEqual(CLASS_SIZES.computer.goal.min);
          // (b) The goal's way into the board's number, ticks 180 to 209, clear of the road and the sweep.
          const into = numberIn(board);
          for (let tick = 180; tick < 210; tick++) {
            const at = goalOnPath(goal, into, (tick - 180) / 30);
            for (const other of [...road, sweep]) {
              expect(near(at, other), `${what} tick ${tick} ${JSON.stringify(at)}`).toBe(false);
            }
          }
        }
      }
    }
  });

  it('puts the count and the goal beside the road at 800 × 280', () => {
    for (const mode of MODES) {
      const area = areaAt('800x280', mode, 0);
      const form: TipForm = mode === 'keys' ? 'keys' : 'touch';
      const layout = startLayout(area, {
        count: true,
        tip: { id: 'steer', form, keys: tipContent('steer', form, 'en', 'right').keys },
      });
      expect(layout.count!.y).toBeGreaterThan(area.horizonY);
      expect(layout.goal!.y).toBeGreaterThan(area.horizonY);
    }
  });
});

/**
 * Spec 050 research R14 (the Coordinator's extra task): at the nine sizes the steer tip alone stands
 * 8 px or more under the safe area's top wherever a place there is clear (the same place or one at
 * most 16 px lower, found here by a 1 px search of the screen), and the count, the goal and the tip
 * together keep the same margin where they sit at the top; elsewhere they keep spec 049's place.
 */
describe('8 px under the safe area top (spec 050 R14)', () => {
  const horizonOf = (area: StartArea) => ({
    x: 0,
    y: area.horizonY,
    width: area.viewport.width,
    height: 0,
  });
  /** A clear place for `r`'s size whose top is 8 px or more under the safe top, at most 16 px under `r`. */
  function lowerPlace(r: Rect, area: StartArea, others: readonly Rect[]): Rect | null {
    const bottom = Math.min(area.safe.bottom, area.upper ?? area.safe.bottom);
    for (let y = area.safe.top + TOP_GAP_PX; y <= r.y + 2 * TOP_GAP_PX; y += 1) {
      if (y + r.height > bottom) break;
      for (let x = area.safe.left; x + r.width <= area.safe.right; x += 1) {
        const at = { x, y, width: r.width, height: r.height };
        if ([...area.avoid, ...others, horizonOf(area)].some((o) => near(at, o))) continue;
        if (area.discs.some((d) => nearDisc(at, d))) continue;
        return at;
      }
    }
    return null;
  }

  it.each(CASES)(
    'keeps the steer tip and the count 8 px down at $size, $mode',
    ({ size, mode }) => {
      const form: TipForm = mode === 'keys' ? 'keys' : 'touch';
      const side = mode === 'touch-left' ? 'left' : 'right';
      let gapped = 0;
      for (const language of LANGUAGES) {
        const tip = {
          id: 'steer' as TipId,
          form,
          keys: tipContent('steer', form, language, side).keys,
        };
        for (const seconds of SECONDS) {
          const area = areaAt(size, mode, seconds);
          const t = startLayout(area, { count: false, tip }).tip!;
          if (t.y >= area.safe.top + TOP_GAP_PX) gapped += 1;
          else expect(lowerPlace(t, area, []), `${language} ${seconds} s`).toBeNull();
        }
        const area = areaAt(size, mode, COUNT_SECONDS);
        const joint = startLayout(area, { count: true, tip });
        const parts = [joint.count!, joint.goal!, joint.tip!];
        for (const [i, part] of parts.entries()) {
          if (part.y >= area.safe.top + TOP_GAP_PX) continue;
          const others = parts.filter((_, j) => j !== i);
          expect(lowerPlace(part, area, others), `${language} part ${i}`).toBeNull();
        }
      }
      // Every upright and computer size has the room: the margin holds at every hour there.
      if (!['800x280', '667x331', '844x390'].includes(size))
        expect(gapped).toBe(LANGUAGES.length * SECONDS.length);
    },
  );
});
