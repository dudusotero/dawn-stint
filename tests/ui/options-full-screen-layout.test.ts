import { describe, expect, it } from 'vitest';
import {
  LINE_HALF_EM,
  LINE_HEIGHT,
  LINE_ICON_EM,
  LINE_PAD_EM,
  MIN_LINE_PX,
} from '../../src/ui/full-screen';
import { LABEL_PAD_EM, menuLayout, MIN_BUTTON_PX, type Rect } from '../../src/ui/menu-layout';
import type { ButtonId } from '../../src/ui/screens';
import { LANGUAGES, TEXT } from '../../src/ui/text';

/** Width of a heavy system sans-serif, wider than Barlow Condensed (spec 003 research R7). */
const EM_PER_CHAR = 0.68;

interface Insets {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
}
const NONE: Insets = { top: 0, right: 0, bottom: 0, left: 0 };
const SIDES: Insets = { top: 0, right: 47, bottom: 21, left: 47 };
const NOTCH: Insets = { top: 47, right: 0, bottom: 34, left: 0 };

/** FR-007's sizes, each with no insets and with the insets a notched phone gives (plan R6). */
const CASES: [number, number, Insets][] = [
  [360, 560, NONE],
  [360, 640, NONE],
  [390, 664, NONE],
  [740, 360, NONE],
  [844, 390, NONE],
  [740, 360, SIDES],
  [844, 390, SIDES],
  [390, 844, NOTCH],
];

const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** The labels of the second column's buttons, in both languages. */
function labelsOf(id: ButtonId): string[] {
  return LANGUAGES.flatMap((language) => {
    const text = TEXT[language];
    switch (id) {
      case 'effects':
        return [text.effectsFull, text.effectsReduced];
      case 'fullScreen':
        return [text.fullScreenOn, text.fullScreenOff, text.fullScreen];
      case 'sides':
        return [text.brakeLeft, text.brakeRight];
      case 'back':
        return [text.back];
      default:
        return [];
    }
  });
}

describe('the options screen with the full-screen button (spec 040 FR-007, SC-002)', () => {
  for (const [width, height, insets] of CASES) {
    for (const touch of [false, true]) {
      it(`fits at ${width} × ${height}, insets ${JSON.stringify(insets)}, touch ${touch}`, () => {
        const safe = {
          left: insets.left,
          top: insets.top,
          right: width - insets.right,
          bottom: height - insets.bottom,
        };
        const layout = menuLayout(
          'options',
          width,
          height,
          touch,
          false,
          false,
          {
            safe,
            horizonY: 0.2 * height,
          },
          true,
        );
        const entries = Object.entries(layout.buttons) as [ButtonId, Rect][];
        expect(entries.map(([id]) => id)).toContain('fullScreen');
        expect(entries.some(([id]) => id === 'sides')).toBe(touch);
        for (const [id, r] of entries) {
          expect(r.width, id).toBeGreaterThanOrEqual(MIN_BUTTON_PX);
          expect(r.height, id).toBeGreaterThanOrEqual(MIN_BUTTON_PX);
          expect(r.x, id).toBeGreaterThanOrEqual(safe.left);
          expect(r.y, id).toBeGreaterThanOrEqual(safe.top);
          expect(r.x + r.width, id).toBeLessThanOrEqual(safe.right);
          expect(r.y + r.height, id).toBeLessThanOrEqual(safe.bottom);
          for (const [other, o] of entries)
            if (other !== id) expect(overlaps(r, o), `${id} over ${other}`).toBe(false);
          for (const label of labelsOf(id)) {
            const needed = (label.length * EM_PER_CHAR + 2 * LABEL_PAD_EM) * layout.fontPx;
            expect(needed, `${label} in ${id}`).toBeLessThanOrEqual(r.width);
          }
        }
        if (layout.logo) for (const [, r] of entries) expect(overlaps(layout.logo, r)).toBe(false);
        // The home-screen line: two lines at 12 px or more, beside the icon, inside the button.
        const button = layout.buttons.fullScreen as Rect;
        expect(layout.linePx).toBeGreaterThanOrEqual(MIN_LINE_PX);
        const lineWidth = (LINE_HALF_EM + LINE_ICON_EM + 2 * LINE_PAD_EM) * layout.linePx;
        expect(lineWidth).toBeLessThanOrEqual(button.width);
        expect(2 * LINE_HEIGHT * layout.linePx).toBeLessThanOrEqual(button.height);
      });
    }
  }

  it('puts the effects, the full-screen button, the sides and Back in the second column when split', () => {
    const layout = menuLayout('options', 740, 360, true, false, false, undefined, true);
    const { language, mute, effects, fullScreen, sides, back } = layout.buttons as Record<
      ButtonId,
      Rect
    >;
    expect(mute.x).toBe(language.x);
    for (const r of [fullScreen, sides, back]) expect(r.x).toBe(effects.x);
    expect(effects.x).toBeGreaterThan(language.x);
    expect(fullScreen.y).toBeGreaterThan(effects.y);
    expect(sides.y).toBeGreaterThan(fullScreen.y);
  });
});
