import { describe, expect, it } from 'vitest';
import {
  INVITE_EM,
  LABEL_PAD_EM,
  MIN_BUTTON_PX,
  menuLayout,
  type MenuLayout,
  type Rect,
} from '../../src/ui/menu-layout';
import type { ButtonId } from '../../src/ui/screens';
import { TEXT, LANGUAGES } from '../../src/ui/text';

/** Spec 051 FR-001's eleven sizes. */
const SIZES: [number, number][] = [
  [1280, 720],
  [844, 390],
  [800, 280],
  [740, 280],
  [640, 280],
  [667, 331],
  [390, 664],
  [393, 659],
  [360, 640],
  [412, 732],
  [390, 844],
];
/** The standings' beside form's labels where today's are already under 16 px (FR-001). */
const TODAY_PX: Record<string, number> = { '640x280': 11, '667x331': 14 };
const EM_PER_CHAR = 0.68;

const overlaps = (a: Rect, b: Rect) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
const inside = (r: Rect, w: number, h: number) =>
  r.x >= 0 && r.y >= 0 && r.x + r.width <= w && r.y + r.height <= h;
/** Whether a label (its longest line) fits a button at `px`, measured as the menus' tests do. */
const fits = (label: string, r: Rect, px: number) => {
  const longest = Math.max(...label.split('\n').map((line) => [...line].length));
  return (longest * EM_PER_CHAR + 2 * LABEL_PAD_EM) * px <= r.width + 0.5;
};

const SCREENS: [string, (w: number, h: number) => MenuLayout][] = [
  ['the race alone’s result', (w, h) => menuLayout('result', w, h, true)],
  [
    'the race of the day’s result',
    (w, h) => menuLayout('result', w, h, true, false, false, undefined, false, true),
  ],
  ['a guest’s standings', (w, h) => menuLayout('result', w, h, true, true, false)],
  ['the host’s standings', (w, h) => menuLayout('result', w, h, true, true, true)],
];

describe.each(SIZES)('“Invite a friend” at %d × %d (spec 051 FR-001, SC-004)', (w, h) => {
  it.each(SCREENS)('on %s: shown, whole, clear of everything, readable', (name, of) => {
    const layout = of(w, h);
    const buttons = Object.entries(layout.buttons) as [ButtonId, Rect][];
    expect(buttons.map(([id]) => id)).toContain('invite');
    const boxes = [layout.panel, layout.side].filter((r): r is Rect => !!r);
    const twoLine = new Set(layout.twoLine ?? []);
    buttons.forEach(([id, r], i) => {
      expect(inside(r, w, h), `${name} ${id}`).toBe(true);
      expect(r.height, `${name} ${id}`).toBeGreaterThanOrEqual(MIN_BUTTON_PX);
      for (const [, other] of buttons.slice(i + 1)) expect(overlaps(r, other)).toBe(false);
      for (const box of boxes) expect(overlaps(r, box), `${name} ${id}`).toBe(false);
      const px = layout.fonts?.[id] ?? layout.fontPx;
      const least = name.includes('standings') ? (TODAY_PX[`${w}x${h}`] ?? 16) : 16;
      expect(px, `${name} ${id}`).toBeGreaterThanOrEqual(least);
      if (id !== 'invite') return;
      for (const language of LANGUAGES) {
        const text = TEXT[language];
        for (const label of [
          twoLine.has('invite') ? text.inviteLines : text.invite,
          text.connecting,
          text.copied,
          text.notShared,
        ])
          expect(fits(label, r, px), `${name}: ${label}`).toBe(true);
      }
    });
  });
});

describe('the result’s arrangement (spec 051 research R10)', () => {
  it('takes three rows where they fit and one row of every button on the low screens', () => {
    const tall = menuLayout('result', 390, 664).buttons;
    expect(tall.invite!.y).toBeGreaterThan(tall.raceAgain!.y);
    expect(tall.menu!.y).toBeGreaterThan(tall.invite!.y);
    for (const [w, h] of [
      [844, 390],
      [640, 280],
    ] as const) {
      const daily = menuLayout('result', w, h, true, false, false, undefined, false, true).buttons;
      const ys = new Set(Object.values(daily).map((r) => r!.y));
      expect(ys.size).toBe(1);
      expect(Object.keys(daily)).toEqual(['raceAgain', 'invite', 'share', 'menu']);
    }
  });

  it('wraps the invite on two lines in the standings’ narrow column only', () => {
    expect(menuLayout('result', 640, 280, true, true, true).twoLine).toEqual(['invite']);
    expect(menuLayout('result', 390, 844, true, true, true).twoLine).toBeUndefined();
    expect(INVITE_EM).toBeCloseTo(15 * EM_PER_CHAR + 2 * LABEL_PAD_EM);
  });
});
