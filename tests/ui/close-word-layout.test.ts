/**
 * Spec 052 FR-004, FR-005, SC-004: at the nine sizes (800 × 280 and 667 × 331 recorded on the build
 * for it), the word of a chain ("Close! ×12" / "Fino! ×12", from 28 px down to 20) and the total
 * ("12 in a row" / "12 seguidos", 16 px) stand under the same rules as the single word, wherever it
 * stands.
 *
 * Spec 039 FR-003, FR-004, SC-003, plan D6, D9: at the seven sizes, in English and Portuguese, with
 * touch on and off and the brake on either side, the word of a close pass stands on the passed side,
 * at least 16 px, below the horizon line, clear of the road ahead, the scoreboard, the touch buttons
 * and the photo's box; at 844 × 390 with touch both sides of the car fit. The road ahead, the car's
 * sweep, the board and the marks are measured on the production build (`tests/ui/fixtures`); the car's
 * box is projected with the race camera's own math at every offset a close pass can have.
 */
import { describe, expect, it } from 'vitest';
import type { CloseSide } from '../../src/core/close-passes';
import { VEHICLE_SIZE } from '../../src/core/traffic';
import { frameFor, projectShare, RACE_CAMERA } from '../../src/render/framing';
import { TOTAL_PX } from '../../src/render/close-look';
import {
  WORD_PX,
  closeWordLayout,
  createCloseWordLayout,
  sizesFrom,
  type CloseWordInput,
} from '../../src/ui/close-word-layout';
import type { Rect } from '../../src/ui/menu-layout';
import { quickButtonLayout } from '../../src/ui/online-layout';
import { photoLayout, type RoadBand } from '../../src/ui/photo-layout';
import type { Box } from '../../src/ui/touch-layout';
import { brakeRect, nitroRect, plainArea, ringOverhang } from '../../src/ui/touch-layout';
import screens from './fixtures/close-word-screens.json';

type Screen = (typeof screens)['1280x720'];
const SIZES = [
  '1280x720',
  '844x390',
  '800x280',
  '667x331',
  '390x664',
  '393x659',
  '360x640',
  '412x732',
  '390x844',
];
/** The word's box, larger than "Close!" and "Fino!" at 20 px in the display face. */
const WORD = { width: 64, height: 24 };
/** At 20 px, larger than "Close! ×12" (72 × 22 on the build) and "Fino! ×12" (63 × 22). */
const CHAIN_WORD = { width: 80, height: 24 };
/** At 20 px, larger than "12 in a row" (76 × 22 on the build) and "12 seguidos" (84 × 22). */
const TOTAL_WORD = { width: 92, height: 24 };
/** The three texts: the single word, the chain's word at its sizes and the total at its own. */
const TEXTS = [
  { name: 'Close!', word: WORD, sizes: [WORD_PX] },
  { name: 'Close! ×12', word: CHAIN_WORD, sizes: sizesFrom(28) },
  { name: '12 in a row', word: TOTAL_WORD, sizes: [TOTAL_PX] },
] as const;
/** The box `stage.carRect` measures: a traffic car's footprint, 2 m high. */
const CAR = { length: VEHICLE_SIZE.car.length, width: VEHICLE_SIZE.car.width, height: 2 };

const toBox = (r: Rect): Box => ({
  left: r.x,
  top: r.y,
  right: r.x + r.width,
  bottom: r.y + r.height,
});
const toRect = (b: Box): Rect => ({
  x: b.left,
  y: b.top,
  width: b.right - b.left,
  height: b.bottom - b.top,
});
const overlaps = (a: Box, b: Box): boolean =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/** The car's box on screen at `offset` (positive to the left) on a straight road, as the stage projects it. */
function carBox(width: number, height: number, offset: number): Box {
  const frame = frameFor(width / height, RACE_CAMERA);
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  for (const z of [-CAR.length / 2, CAR.length / 2]) {
    for (const x of [offset - CAR.width / 2, offset + CAR.width / 2]) {
      for (const y of [0, CAR.height]) {
        const p = projectShare({ x, y, z }, frame, width / height);
        left = Math.min(left, p.x * width);
        right = Math.max(right, p.x * width);
        top = Math.min(top, p.y * height);
        bottom = Math.max(bottom, p.y * height);
      }
    }
  }
  return { left, top, right, bottom };
}

/**
 * The car's offsets for a close pass on `side`: the vehicle passed in a lane on that side, the car
 * from its own lane's centre to beside it (lanes 3.5 m wide, centres at −3.5, 0 and 3.5).
 */
function offsetsFor(side: CloseSide): number[] {
  const out: number[] = [];
  for (let o = -1.5; o <= 4.5; o += 0.5) out.push(side === 'right' ? o : -o);
  return out;
}

interface Case {
  readonly size: string;
  readonly mode: 'keys' | 'touch-left' | 'touch-right';
  readonly language: 'en' | 'pt';
}

const CASES: Case[] = [];
for (const size of SIZES)
  for (const mode of ['keys', 'touch-left', 'touch-right'] as const)
    for (const language of ['en', 'pt'] as const) CASES.push({ size, mode, language });

function setup({ size, mode, language }: Case) {
  const screen = (screens as Record<string, Screen>)[size]!;
  const [w, h] = size.split('x').map(Number) as [number, number];
  const touch = mode !== 'keys';
  const side = mode === 'touch-right' ? 'right' : 'left';
  const area = plainArea(w, h, screen.horizon, side);
  const board = (screen.boards as Record<string, Box>)[`${mode}/${language}`]!;
  const road: RoadBand[] = screen.road.map(([top, height, left, right]) => ({
    top: top!,
    height: height!,
    left: left!,
    right: right!,
  }));
  const sweep = toRect(screen.sweep);
  const buttons: Rect[] = [];
  if (touch) {
    buttons.push(brakeRect(area), nitroRect(area));
    // The pause button by the brake, as `main.ts` places it.
    buttons.push(quickButtonLayout(area, [ringOverhang(area), sweep, toRect(board)]));
  }
  // The photo's box where spec 037 puts it below the horizon (upright phones put it in the sky).
  const photo =
    w > h ? photoLayout({ area, sweep, board: toRect(board), avoid: buttons, road }) : null;
  const avoid: Box[] = [board, ...buttons.map(toBox), ...(photo ? [toBox(photo.rect)] : [])];
  return { w, h, area, road, avoid, horizon: screen.horizon };
}

describe('the word of a close pass (SC-003)', () => {
  it.each(CASES)(
    'stands on the passed side, clear of everything, at $size, $mode, $language',
    (c) => {
      const { w, h, area, road, avoid, horizon } = setup(c);
      const out = createCloseWordLayout();
      expect(WORD_PX).toBeGreaterThanOrEqual(16);
      expect(sizesFrom(28)).toEqual([28, 26, 24, 22, 20]);
      // Spec 039's seven sizes keep the single word on the passed side; at spec 052's two new
      // sizes the texts show wherever the single word shows, on either side (SC-004).
      const passedSide = !['800x280', '667x331'].includes(c.size);
      const single = createCloseWordLayout();
      let shown = 0;
      for (const text of TEXTS)
        for (const side of ['left', 'right'] as const) {
          for (const offset of offsetsFor(side)) {
            const car = carBox(w, h, offset);
            const base = { width: w, height: h, safe: area.safe, horizonY: horizon, car, side };
            closeWordLayout({ ...base, word: WORD, road, avoid }, single);
            const input: CloseWordInput = {
              width: w,
              height: h,
              safe: area.safe,
              horizonY: horizon,
              car,
              side,
              word: text.word,
              sizes: text.sizes,
              road,
              avoid,
            };
            closeWordLayout(input, out);
            const where = `${text.name}: ${side} at ${offset} m`;
            expect(out.shown, where).toBe(passedSide || single.shown);
            if (!out.shown) continue;
            shown += 1;
            // The single word and the total stand on the passed side at spec 039's sizes; the
            // chain's word steps down there before it takes the other side.
            if (passedSide && text.sizes.length === 1) expect(out.side, where).toBe(side);
            expect(out.px, where).toBeGreaterThanOrEqual(text.sizes[text.sizes.length - 1]!);
            expect(out.width, where).toBe(Math.ceil((text.word.width * out.px) / WORD_PX));
            const box = {
              left: out.left,
              top: out.top,
              right: out.left + out.width,
              bottom: out.top + out.height,
            };
            expect(box.top, where).toBeGreaterThanOrEqual(horizon);
            expect(box.left).toBeGreaterThanOrEqual(0);
            expect(box.right).toBeLessThanOrEqual(w);
            expect(box.bottom).toBeLessThanOrEqual(h);
            // Beside the car, not over it.
            expect(overlaps(box, car), where).toBe(false);
            for (const other of avoid) expect(overlaps(box, other), where).toBe(false);
            for (const band of road)
              expect(
                overlaps(box, {
                  left: band.left,
                  top: band.top,
                  right: band.right,
                  bottom: band.top + band.height,
                }),
                where,
              ).toBe(false);
          }
        }
      // Every text shows in most places at every size.
      expect(shown).toBeGreaterThan(TEXTS.length * 13);
    },
  );

  it('takes the other side when the passed side has no room, and none when neither has', () => {
    const { w, h, area, road, horizon } = setup({ size: '1280x720', mode: 'keys', language: 'en' });
    const car = carBox(w, h, 0);
    const out = createCloseWordLayout();
    const base = { width: w, height: h, safe: area.safe, horizonY: horizon, car, word: WORD, road };
    const leftHalf: Box = { left: 0, top: 0, right: (car.left + car.right) / 2, bottom: h };
    closeWordLayout({ ...base, side: 'left', avoid: [leftHalf] }, out);
    expect(out).toMatchObject({ shown: true, side: 'right' });
    closeWordLayout(
      { ...base, side: 'left', avoid: [{ left: 0, top: 0, right: w, bottom: h }] },
      out,
    );
    expect(out).toMatchObject({ shown: false, side: null });
  });
});

describe('a word keeps the place it was born at while that is clear (spec 052 FR-004)', () => {
  const free: CloseWordInput = {
    width: 800,
    height: 400,
    safe: { left: 0, top: 0, right: 800, bottom: 400 },
    horizonY: 100,
    car: { left: 360, top: 200, right: 420, bottom: 260 },
    side: 'left',
    word: { width: 80, height: 24 },
    sizes: sizesFrom(28),
    road: [],
    avoid: [],
    id: 900,
  };
  /** A box over the whole left of the car, and one that leaves room only for the smallest size. */
  const leftWall: Box = { left: 200, top: 180, right: 356, bottom: 300 };
  const rightWall: Box = { left: 424, top: 180, right: 700, bottom: 300 };
  const at = (out: ReturnType<typeof createCloseWordLayout>) => [out.side, out.px, out.left];

  it('stays on the side it took when the passed side clears up, and follows the car', () => {
    const out = createCloseWordLayout();
    closeWordLayout({ ...free, avoid: [leftWall] }, out);
    expect(at(out)).toEqual(['right', 28, 426]);
    closeWordLayout({ ...free, car: { ...free.car, right: 430 } }, out);
    expect(at(out)).toEqual(['right', 28, 436]);
  });

  it('keeps its size when a larger one gets room again', () => {
    const out = createCloseWordLayout();
    const tight: Box = { left: 0, top: 180, right: 266, bottom: 300 };
    closeWordLayout({ ...free, avoid: [tight, rightWall] }, out);
    expect(at(out)).toEqual(['left', 20, 274]);
    closeWordLayout(free, out);
    expect(at(out)).toEqual(['left', 20, 274]);
  });

  it('moves when its place is no longer clear, and a new word chooses afresh', () => {
    const out = createCloseWordLayout();
    closeWordLayout(free, out);
    expect(out.side).toBe('left');
    closeWordLayout({ ...free, avoid: [leftWall] }, out);
    expect(out.side).toBe('right');
    closeWordLayout({ ...free, id: 960 }, out);
    expect(out.side).toBe('left');
    // With no room at all it is hidden, and the next frame searches again.
    closeWordLayout({ ...free, id: 960, avoid: [leftWall, rightWall] }, out);
    expect(out.shown).toBe(false);
    closeWordLayout({ ...free, id: 960 }, out);
    expect(at(out)).toEqual(['left', 28, 242]);
  });
});

describe('the marks in the slot of "FULL" (FR-003, plan D6)', () => {
  it.each(SIZES)(
    'are narrower than "FULL" / "CHEIO", so the slot is the word’s width, at %s',
    (size) => {
      const screen = (screens as Record<string, Screen>)[size]!;
      for (const language of ['en', 'pt'] as const) {
        expect(screen.marks[language]).toBeLessThan(screen.slot[language]);
      }
    },
  );
});
