import { describe, expect, it } from 'vitest';
import { standingsLayout } from '../../src/ui/online-layout';
import { ACHIEVEMENTS } from '../../src/core/achievements';
import { achievementsLayout } from '../../src/ui/achievements-layout';
import {
  buttonPose,
  HIGHLIGHT_CLEAR_PX,
  highlightRise,
  highlightShare,
} from '../../src/ui/menu-anim';
import { CAR_NAME, TEXT, LANGUAGES, type Text } from '../../src/ui/text';
import type { ButtonId } from '../../src/ui/screens';
import { MIN_LINE_PX } from '../../src/ui/full-screen';
import {
  GAP_PX,
  hitTest,
  LABEL_PAD_EM,
  menuLayout,
  MIN_BUTTON_PX,
  MIN_LOGO_PX,
  NOTE_CHARS,
  NOTE_EM,
  PANEL_LINES,
  PANEL_PAD_PX,
  roomAbove,
  ROW_EMS,
  type MenuLayout,
  type MenuScreen,
  type Rect,
} from '../../src/ui/menu-layout';

const SIZES: [number, number][] = [
  [1280, 720],
  [390, 844],
  [844, 390],
  [320, 568],
  // Narrow phones in landscape, where the volume's value is tightest (PR #31 review).
  [667, 375],
  [568, 320],
  // A phone's browser with its bars, and the smallest ones (spec 043 FR-002).
  [360, 560],
  [360, 640],
  [390, 664],
  [393, 659],
  [412, 732],
  [740, 360],
];
const SCREENS: MenuScreen[] = [
  'first',
  'title',
  'options',
  'result',
  'pause',
  'giveUp',
  'achievements',
  'car',
];
/** The sizes spec 006 checks with the touch controls on (the options' fifth row). */
const TOUCH_SIZES = new Set(['1280x720', '390x844', '844x390']);
/** Width of a heavy system sans-serif, wider than Barlow Condensed (research R7). */
const EM_PER_CHAR = 0.68;

// The labels each button can show, in both languages: the text table's and the expected ones.
const LABEL_KEYS: Record<ButtonId, (keyof Text)[]> = {
  start: ['start'],
  play: ['play'],
  car: ['car'],
  daily: ['daily'],
  together: ['together'],
  achievements: ['achievements'],
  options: ['options'],
  language: ['languageName'],
  volumeDown: [],
  volumeUp: [],
  mute: ['soundOn', 'soundOff'],
  effects: ['effectsFull', 'effectsReduced'],
  fullScreen: ['fullScreenOn', 'fullScreenOff', 'fullScreen'],
  sides: ['brakeLeft', 'brakeRight'],
  previousCar: [],
  nextCar: [],
  back: ['back'],
  raceAgain: ['raceAgain'],
  share: ['share', 'copied', 'notShared'],
  invite: ['invite', 'copied', 'notShared', 'connecting'],
  rematch: ['rematch'],
  menu: ['menu'],
  open: ['openSwitch'],
  resume: ['resume'],
  giveUp: ['giveUp'],
};
const EXPECTED: Record<ButtonId, string[]> = {
  start: ['Start', 'Começar'],
  play: ['Play', 'Jogar'],
  car: ['Car', 'Carro'],
  daily: ['Race of the day', 'Corrida do dia'],
  together: ['Play together', 'Jogar juntos'],
  achievements: ['Achievements', 'Conquistas'],
  options: ['Options', 'Opções'],
  language: ['English', 'Português'],
  volumeDown: ['−'],
  volumeUp: ['+'],
  mute: ['Sound on', 'Sound off', 'Som ligado', 'Som desligado'],
  effects: ['Effects: full', 'Effects: reduced', 'Efeitos: completos', 'Efeitos: reduzidos'],
  fullScreen: [
    'Full screen: on',
    'Full screen: off',
    'Full screen',
    'Tela cheia: ligada',
    'Tela cheia: desligada',
    'Tela cheia',
  ],
  sides: ['Brake: left', 'Brake: right', 'Freio: esquerda', 'Freio: direita'],
  previousCar: ['‹'],
  nextCar: ['›'],
  back: ['Back', 'Voltar'],
  raceAgain: ['Race again', 'Correr de novo'],
  // Share reads "Copied" or "Not shared" for a moment (spec 043 FR-007).
  share: ['Share', 'Compartilhar', 'Copied', 'Copiado', 'Not shared', 'Não enviado'],
  invite: ['Invite a friend', 'Chamar um amigo', 'Connecting…', 'Conectando…'],
  rematch: ['Rematch', 'Revanche'],
  menu: ['Menu'],
  open: ['Open to everyone', 'Aberta a todos'],
  resume: ['Resume', 'Continuar'],
  giveUp: ['Give up', 'Desistir'],
};
const VOLUME_LABELS = ['Volume 100%'];

function labelsOf(button: ButtonId): string[] {
  const fromTable = LANGUAGES.flatMap((language) =>
    LABEL_KEYS[button].map((key) => TEXT[language][key]),
  );
  return [...EXPECTED[button], ...fromTable];
}

function volumeLabels(): string[] {
  const fromTable = LANGUAGES.map((language) => TEXT[language].volume);
  return [...VOLUME_LABELS, ...fromTable.map((label) => label.replace('{value}', '100'))];
}

function fits(label: string, rect: Rect, fontPx: number): boolean {
  const chars = Array.from(label).length;
  return chars * EM_PER_CHAR * fontPx + 2 * LABEL_PAD_EM * fontPx <= rect.width;
}

function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

describe.each(SIZES)('menuLayout at %d × %d', (width, height) => {
  const cases: [string, MenuScreen, boolean][] = SCREENS.map((screen) => [screen, screen, false]);
  if (TOUCH_SIZES.has(`${width}x${height}`)) cases.push(['options with touch', 'options', true]);
  describe.each(cases)('on the %s screen', (_name, screen, touch) => {
    const layout = menuLayout(screen, width, height, touch);
    const buttons = Object.entries(layout.buttons) as [ButtonId, Rect][];
    const sized: Rect[] = [
      ...buttons.map(([, rect]) => rect),
      ...(layout.logo ? [layout.logo] : []),
      ...(layout.volume ? [layout.volume] : []),
    ];
    const rects: Rect[] = [
      ...sized,
      ...(layout.best ? [layout.best] : []),
      ...(layout.panel ? [layout.panel] : []),
    ];

    it('keeps every rectangle inside the viewport', () => {
      for (const rect of rects) {
        expect(rect.x).toBeGreaterThanOrEqual(0);
        expect(rect.y).toBeGreaterThanOrEqual(0);
        expect(rect.x + rect.width).toBeLessThanOrEqual(width);
        expect(rect.y + rect.height).toBeLessThanOrEqual(height);
      }
    });

    it('makes every button and plate at least 48 × 48', () => {
      for (const rect of sized) {
        expect(rect.width).toBeGreaterThanOrEqual(MIN_BUTTON_PX);
        expect(rect.height).toBeGreaterThanOrEqual(MIN_BUTTON_PX);
      }
    });

    it('overlaps no rectangle with another', () => {
      for (let i = 0; i < rects.length; i += 1)
        for (let j = i + 1; j < rects.length; j += 1)
          expect(overlaps(rects[i] as Rect, rects[j] as Rect)).toBe(false);
    });

    it('fits the longest label of both languages', () => {
      for (const [id, rect] of buttons) {
        const fontPx = layout.fonts?.[id] ?? layout.fontPx;
        expect(fontPx, id).toBeGreaterThanOrEqual(16);
        expect(fontPx, id).toBeLessThanOrEqual(layout.fontPx);
        for (const label of labelsOf(id)) expect(fits(label, rect, fontPx), label).toBe(true);
      }
      if (layout.volume)
        for (const label of volumeLabels())
          expect(fits(label, layout.volume, layout.fontPx), label).toBe(true);
    });

    it('hit-tests each button at its centre and nothing between buttons', () => {
      for (const [id, rect] of buttons)
        expect(hitTest(layout, rect.x + rect.width / 2, rect.y + rect.height / 2)).toBe(id);
      for (const [, a] of buttons)
        for (const [, b] of buttons) {
          const xOverlap = a.x < b.x + b.width && b.x < a.x + a.width;
          const yOverlap = a.y < b.y + b.height && b.y < a.y + a.height;
          // Neighbours in a column: the middle of the gap between them.
          const gap = b.y - (a.y + a.height);
          if (xOverlap && gap > 0 && gap <= 2 * GAP_PX) {
            const x = (Math.max(a.x, b.x) + Math.min(a.x + a.width, b.x + b.width)) / 2;
            expect(hitTest(layout, x, a.y + a.height + gap / 2)).toBeNull();
          }
          // Neighbours in a row: just outside each one's facing edge.
          if (yOverlap && a.x + a.width < b.x) {
            const y = (Math.max(a.y, b.y) + Math.min(a.y + a.height, b.y + b.height)) / 2;
            expect(hitTest(layout, a.x + a.width + 1, y)).toBeNull();
            expect(hitTest(layout, b.x - 1, y)).toBeNull();
          }
        }
    });
  });
});

describe('the title and the list of achievements (spec 021 FR-007)', () => {
  const rowsOf = (width: number, height: number) =>
    new Set(Object.values(menuLayout('title', width, height).buttons).map((rect) => rect!.y)).size;

  it('takes five rows at 1280 × 720, four at 390 × 844 and three at 844 × 390, Play beside Car', () => {
    expect(rowsOf(1280, 720)).toBe(5);
    expect(rowsOf(390, 844)).toBe(4);
    expect(rowsOf(844, 390)).toBe(3);
    for (const [width, height] of SIZES) {
      const { play, car } = menuLayout('title', width, height).buttons;
      expect([car!.y, car!.x > play!.x]).toEqual([play!.y, true]);
    }
  });

  it('has the race of the day right under Play, in no more rows than before (spec 043 FR-002)', () => {
    for (const [width, height] of SIZES) {
      const { play, daily } = menuLayout('title', width, height).buttons;
      expect([daily!.x, daily!.y]).toEqual([play!.x, play!.y + play!.height + GAP_PX]);
    }
    // Four rows on a phone held upright, so the car above stays clear; five where Play together and
    // the achievements would not fit side by side.
    for (const [width, height] of [
      [360, 560],
      [360, 640],
      [390, 664],
    ] as const)
      expect(rowsOf(width, height)).toBe(4);
    expect(rowsOf(320, 568)).toBe(5);
    expect(rowsOf(740, 360)).toBe(3);
  });

  // Three columns where the screen is wide enough (spec 052 FR-007): also in a laptop's browser window.
  it.each([
    [1280, 720, 3],
    [1280, 580, 3],
    [1366, 650, 3],
    [1180, 820, 3],
    [1024, 768, 2],
  ])('shows every row, the heading and Back at once at %d × %d', (width, height, columns) => {
    const safe = { left: 0, top: 0, right: width, bottom: height };
    const layout = achievementsLayout(width, height, safe);
    const { heading, list, back, rowPx, namePx, conditionPx } = layout;
    expect(layout.columns).toBe(columns);
    expect(list.height).toBeGreaterThanOrEqual(Math.ceil(ACHIEVEMENTS.length / columns) * rowPx);
    expect(rowPx).toBeGreaterThanOrEqual(namePx * 1.15 + conditionPx * 1.2);
    expect(ACHIEVEMENTS).toHaveLength(31);
    // Each column keeps the longest condition on one line: 282 px at 14 px, 302 px at 15 px, beside
    // a trophy of 36 px, inside 12 px on both sides and between the columns.
    const column = (list.width - 24 - 12 * (columns - 1)) / columns;
    expect(column - 36).toBeGreaterThanOrEqual(conditionPx > 14 ? 302 : 282);
    expect(Math.min(namePx - 16, conditionPx - 14)).toBeGreaterThanOrEqual(0);
    for (const r of [heading, list, back]) {
      expect(Math.min(r.x, r.y)).toBeGreaterThanOrEqual(0);
      expect(r.x + r.width).toBeLessThanOrEqual(width);
      expect(r.y + r.height).toBeLessThanOrEqual(height);
    }
    expect(heading.y + heading.height).toBeLessThanOrEqual(list.y);
    expect(list.y + list.height).toBeLessThanOrEqual(back.y - litRise(back));
    expect(menuLayout('achievements', width, height).buttons).toEqual({ back });
  });

  // Thirteen rows since spec 041 (rows of at least 40 px): a tall phone scrolls them too.
  it.each([
    [375, 480],
    [844, 390],
    [390, 844],
  ])('leaves Back in sight and scrolls the rows at %d × %d', (width, height) => {
    const layout = achievementsLayout(width, height, {
      left: 0,
      top: 0,
      right: width,
      bottom: height,
    });
    const rows = Math.ceil(ACHIEVEMENTS.length / layout.columns);
    expect(layout.list.height).toBeLessThan(rows * layout.rowPx);
    expect(layout.rowPx).toBeGreaterThanOrEqual(38);
    const { list, back } = layout;
    expect(list.y + list.height).toBeLessThanOrEqual(back.y - litRise(back));
    expect(layout.back.y + layout.back.height).toBeLessThanOrEqual(height);
  });
});

/** How far the highlighted Back, 6 px up and tilted by 3°, reaches over its place. */
const litRise = (back: Rect): number => 6 + (back.width / 2) * Math.sin(Math.PI / 60);

describe('the car screen (spec 022 FR-002)', () => {
  it.each(SIZES)(
    'has the name between the arrows, at least 20 px and not cut, at %d × %d',
    (w, h) => {
      const { buttons, panel, textPx } = menuLayout('car', w, h);
      expect(textPx).toBeGreaterThanOrEqual(20);
      expect(textPx).toBeLessThanOrEqual(28);
      expect(panel!.x).toBeGreaterThan(buttons.previousCar!.x);
      expect(panel!.x).toBeLessThan(buttons.nextCar!.x);
      for (const name of LANGUAGES.flatMap((language) => Object.values(CAR_NAME[language])))
        expect(name.length * EM_PER_CHAR * textPx, name).toBeLessThanOrEqual(panel!.width);
    },
  );
});

describe('the car screen line (spec 053 FR-007, SC-004)', () => {
  const ELEVEN: [number, number][] = [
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
  const inside = (r: Rect, w: number, h: number) =>
    r.x >= 0 && r.y >= 0 && r.x + r.width <= w && r.y + r.height <= h;
  const apart = (a: Rect, b: Rect) =>
    a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;

  it.each(ELEVEN)(
    'fits on one line under the name, clear of the arrows and Back, at %d × %d',
    (w, h) => {
      const layout = menuLayout('car', w, h);
      const { note, notePx, panel, buttons, textPx } = layout;
      expect(notePx).toBeGreaterThanOrEqual(MIN_LINE_PX);
      expect(notePx).toBeLessThanOrEqual(textPx);
      for (const language of LANGUAGES) {
        const line = TEXT[language].carNote;
        expect(line.length * NOTE_EM * notePx!, line).toBeLessThanOrEqual(note!.width);
        expect(line.length).toBeLessThanOrEqual(NOTE_CHARS);
      }
      expect(inside(note!, w, h)).toBe(true);
      for (const other of [panel!, buttons.previousCar!, buttons.nextCar!, buttons.back!])
        expect(apart(note!, other)).toBe(true);
      // Under the name row and above Back, inside the column the buttons keep clear of the car.
      expect(note!.y).toBeGreaterThanOrEqual(panel!.y + panel!.height);
      expect(note!.y + note!.height).toBeLessThanOrEqual(buttons.back!.y);
      expect(note!.x).toBe(buttons.back!.x);
      expect(note!.width).toBe(buttons.back!.width);
    },
  );

  it('is inside the safe area', () => {
    const area = {
      safe: { left: 44, top: 20, right: 800, bottom: 360 },
      horizonY: 100,
    };
    const { note } = menuLayout('car', 844, 390, false, false, false, area);
    expect(note!.x).toBeGreaterThanOrEqual(44);
    expect(note!.y + note!.height).toBeLessThanOrEqual(360);
    expect(note!.x + note!.width).toBeLessThanOrEqual(800);
  });

  it('is only on the car screen', () => {
    expect(menuLayout('title', 1280, 720).note).toBeUndefined();
    expect(menuLayout('options', 390, 844).note).toBeUndefined();
  });
});

describe('the options screen with touch (spec 006)', () => {
  it('adds the sides button before Back and keeps the other screens as they were', () => {
    for (const [width, height] of [
      [390, 844],
      [844, 390],
    ] as const) {
      const layout = menuLayout('options', width, height, true);
      const { mute, effects, sides, back } = layout.buttons;
      expect(sides).toBeDefined();
      // In reading order: down a column, then the next column (spec 008 research R10).
      const after = (a: Rect, b: Rect) => a.x > b.x + b.width - 1 || (a.x === b.x && a.y > b.y);
      expect(after(effects!, mute!)).toBe(true);
      expect(after(sides!, effects!)).toBe(true);
      expect(after(back!, sides!)).toBe(true);
      expect(menuLayout('options', width, height)).not.toHaveProperty('buttons.sides');
      expect(menuLayout('title', width, height, true)).toEqual(menuLayout('title', width, height));
    }
  });
});

describe('the options screen with Reduce effects (spec 008 FR-007)', () => {
  it('has the effects button after the mute, in one column at 390 × 844 and two at 844 × 390 with touch', () => {
    const portrait = menuLayout('options', 390, 844, true);
    expect(portrait.buttons.effects!.x).toBe(portrait.buttons.mute!.x);
    expect(portrait.buttons.effects!.y).toBeGreaterThan(portrait.buttons.mute!.y);
    const landscape = menuLayout('options', 844, 390, true);
    const { language, effects, back } = landscape.buttons;
    expect(effects!.x).toBeGreaterThan(language!.x + language!.width);
    expect(effects!.y).toBe(language!.y);
    expect(back!.x).toBe(effects!.x);
    expect(landscape.logo!.height).toBeGreaterThanOrEqual(MIN_BUTTON_PX);
  });
});

describe('the best line and the result screen (spec 007 FR-005 to FR-007)', () => {
  /** The text typeface (Barlow Condensed 600) is narrower than the buttons' heavy fallback. */
  const TEXT_EM = 0.6;
  const LONGEST_BEST = 'Recorde: 12 dias · 104,3 km';
  const LONGEST_ROW = 'Recorde   12 dias · 104,3 km';
  const QA_SIZES: [number, number][] = [
    [1280, 720],
    [390, 844],
    [844, 390],
  ];

  it.each(QA_SIZES)('fits the best line under the logo, above the buttons, at %d × %d', (w, h) => {
    const layout = menuLayout('title', w, h);
    const best = layout.best!;
    expect(best.y).toBeGreaterThanOrEqual(layout.logo!.y + layout.logo!.height);
    expect(best.x + best.width).toBeLessThanOrEqual(w);
    expect(layout.textPx).toBeGreaterThanOrEqual(16);
    expect(LONGEST_BEST.length * TEXT_EM * layout.textPx).toBeLessThanOrEqual(best.width);
    for (const rect of Object.values(layout.buttons))
      expect(best.y + best.height).toBeLessThan(rect!.y);
  });

  it.each(QA_SIZES)('an online race’s result is laid out as the standings at %d × %d', (w, h) => {
    const layout = menuLayout('result', w, h, false, true);
    const { panel, buttons, textPx } = standingsLayout(w, h);
    expect(layout).toMatchObject({ panel, buttons, textPx, logo: null, best: null });
    expect(layout.buttons.open).toBeUndefined();
    const withSwitch = menuLayout('result', w, h, false, true, true);
    expect(withSwitch.buttons).toEqual(standingsLayout(w, h, true).buttons);
  });

  it.each(QA_SIZES)('puts the result texts above Race again and Menu at %d × %d', (w, h) => {
    const layout = menuLayout('result', w, h);
    const panel = layout.panel!;
    const { raceAgain, menu } = layout.buttons;
    expect(panel.y + panel.height).toBeLessThanOrEqual(raceAgain!.y);
    // Spec 050 FR-004: 844 × 390 takes one row of buttons, so the reason and the tip fit the panel.
    if (w === 844) expect(menu!.y).toBe(raceAgain!.y);
    else expect(menu!.y).toBeGreaterThan(raceAgain!.y);
    expect(layout.textPx).toBeGreaterThanOrEqual(16);
    expect(layout.textPx * 9.1 + 24).toBeLessThanOrEqual(panel.height);
    expect(LONGEST_ROW.length * TEXT_EM * layout.textPx + 24).toBeLessThanOrEqual(panel.width);
  });

  it.each(SIZES)(
    'fits the race of the day’s rows in both languages at %d × %d (spec 043 FR-006)',
    (w, h) => {
      const layout = menuLayout('result', w, h, false, false, false, undefined, false, true);
      const panel = layout.panel!;
      expect(layout.textPx).toBeGreaterThanOrEqual(16);
      expect(layout.textPx * 9.1 + 24).toBeLessThanOrEqual(panel.height);
      // Measured in Chromium with Barlow Condensed 600 (label, the 1 em gap, value): the widest
      // rows of a race of the day are narrower than the rows' budget, `ROW_EMS`.
      const widest = Math.max(5.3 + 1 + 6.28, 5.27 + 1 + 6.11);
      expect(widest).toBeLessThanOrEqual(ROW_EMS);
      expect(widest * layout.textPx + 24).toBeLessThanOrEqual(panel.width);
    },
  );

  // 568 × 320 is a low window: its three buttons share a row, checked with the others below; so are
  // the landscape windows whose panel needs one row for spec 050's reason and tip.
  const twoRows = ([w, h]: readonly number[]) => {
    const { raceAgain, menu } = menuLayout('result', w!, h!).buttons;
    return menu!.y > raceAgain!.y;
  };
  it.each([...SIZES.filter(([, h]) => h !== 320), [360, 560], [740, 360]].filter(twoRows))(
    'has Share beside Menu under Race again in the race of the day at %d × %d (spec 043 FR-006)',
    (w, h) => {
      const usual = menuLayout('result', w, h);
      const layout = menuLayout('result', w, h, false, false, false, undefined, false, true);
      const { raceAgain, share, menu } = layout.buttons as Record<ButtonId, Rect>;
      // The texts and Race again stay where every result has them.
      expect([layout.panel, layout.textPx, layout.fontPx]).toEqual([
        usual.panel,
        usual.textPx,
        usual.fontPx,
      ]);
      expect([raceAgain.x, raceAgain.y]).toEqual([
        usual.buttons.raceAgain!.x,
        usual.buttons.raceAgain!.y,
      ]);
      expect([share.x, share.y, share.width]).toEqual([raceAgain.x, menu.y, menu.width]);
      expect(menu.y).toBe(usual.buttons.menu!.y);
      expect(menu.x).toBe(share.x + share.width + GAP_PX);
      expect(Math.abs(menu.x + menu.width - raceAgain.x - raceAgain.width)).toBeLessThanOrEqual(1);
      expect(menu.x + menu.width).toBeLessThanOrEqual(w);
      for (const id of ['raceAgain', 'share', 'menu'] as const) {
        const fontPx = layout.fonts?.[id] ?? layout.fontPx;
        expect(fontPx).toBeGreaterThanOrEqual(16);
        for (const label of labelsOf(id))
          expect(fits(label, layout.buttons[id]!, fontPx), label).toBe(true);
      }
    },
  );
});

describe('the pause screen and its question (spec 017 FR-004, FR-005)', () => {
  // The race's horizon as drawn, and a phone's insets (a notch, the home bar).
  const AREAS = [
    { width: 1280, height: 720, horizonY: 126, inset: [0, 0, 0, 0] },
    { width: 390, height: 844, horizonY: 148, inset: [47, 0, 34, 0] },
    { width: 844, height: 390, horizonY: 68, inset: [0, 47, 21, 47] },
  ] as const;

  it.each(AREAS)(
    'US2-4: lie inside the safe area and below the horizon at $width × $height',
    ({ width, height, horizonY, inset }) => {
      const [top, right, bottom, left] = inset;
      const safe = { left, top, right: width - right, bottom: height - bottom };
      const of = (screen: MenuScreen) =>
        menuLayout(screen, width, height, true, false, false, { safe, horizonY });
      const texts = { pause: ['paused'], giveUp: ['askGiveUp'] } as const;
      for (const screen of ['pause', 'giveUp'] as const) {
        const layout = of(screen);
        const panel = layout.panel!;
        // Room for a highlighted button, lifted 6 px and tilted 3°.
        const tilt = (r: Rect) => 6 + (Math.sin((3 * Math.PI) / 180) * r.width) / 2;
        expect(panel.y).toBeGreaterThan(horizonY);
        const all = [panel, ...Object.values(layout.buttons)];
        all.forEach((r, i) => {
          expect(r.x).toBeGreaterThanOrEqual(safe.left);
          expect(r.x + r.width).toBeLessThanOrEqual(safe.right);
          expect(r.y + r.height).toBeLessThanOrEqual(safe.bottom);
          const next = all[i + 1];
          if (next) expect(next.y - tilt(next)).toBeGreaterThanOrEqual(r.y + r.height);
        });
        expect(layout.textPx).toBeGreaterThanOrEqual(16);
        for (const key of texts[screen])
          for (const language of LANGUAGES)
            expect(fits(TEXT[language][key], panel, layout.textPx)).toBe(true);
      }
      expect(overlaps(of('pause').buttons.giveUp!, of('giveUp').buttons.giveUp!)).toBe(false);
    },
  );
});

describe('a landscape window as low as a phone on its side with the browser’s bar', () => {
  // A 360 px Android phone in Chrome (740 × 280, 800 × 280, 640 × 280), a small iPhone in Safari, and
  // the race's horizon as drawn there.
  const LOW: [number, number, number][] = [
    [800, 280, 49],
    [740, 280, 49],
    [640, 280, 49],
    [667, 331, 58],
  ];
  const inside = (r: Rect, w: number, h: number) =>
    r.x >= 0 && r.y >= 0 && r.x + r.width <= w && r.y + r.height <= h;

  it.each(LOW)('keeps the pause and its question whole at %d × %d', (w, h, horizonY) => {
    const area = { safe: { left: 0, top: 0, right: w, bottom: h }, horizonY };
    const of = (screen: MenuScreen) => menuLayout(screen, w, h, true, false, false, area, true);
    for (const screen of ['pause', 'giveUp'] as const) {
      const { panel, buttons, fontPx } = of(screen);
      const rects = Object.entries(buttons) as [ButtonId, Rect][];
      expect(panel!.y).toBeGreaterThan(horizonY);
      rects.forEach(([id, r], i) => {
        expect(inside(r, w, h)).toBe(true);
        expect(r.height).toBeGreaterThanOrEqual(MIN_BUTTON_PX);
        expect(r.y).toBeGreaterThan(panel!.y + panel!.height);
        for (const [, other] of rects.slice(i + 1)) expect(overlaps(r, other)).toBe(false);
        for (const label of labelsOf(id)) expect(fits(label, r, fontPx)).toBe(true);
      });
    }
    // US2 AS1 to AS3 (spec 044): Resume across the row of Options and Give up, the question's
    // Back left of Give up in one row; at 667 × 331 whichever layout it takes.
    const pause = of('pause').buttons;
    const question = of('giveUp').buttons;
    if (pause.options!.y === pause.giveUp!.y) {
      expect(pause.resume!.y).toBeLessThan(pause.options!.y);
      expect(pause.options!.x).toBe(pause.resume!.x);
      expect(pause.giveUp!.x + pause.giveUp!.width).toBe(pause.resume!.x + pause.resume!.width);
      expect(question.back!.y).toBe(question.giveUp!.y);
      expect(question.back!.x + question.back!.width).toBeLessThan(question.giveUp!.x);
    } else {
      expect(w === 667).toBe(true);
      expect(pause.options!.width).toBe(pause.resume!.width);
    }
    // A double tap on the pause's Give up never gives up.
    const { x, y, width, height } = of('pause').buttons.giveUp!;
    expect(hitTest(of('giveUp'), x + width / 2, y + height / 2)).toBeNull();
  });

  it.each(LOW)('drops the logo from the options where it has no room at %d × %d', (w, h) => {
    const { logo, buttons } = menuLayout('options', w, h, true, false, false, undefined, true);
    const top = Math.min(...Object.values(buttons).map((r) => r!.y));
    for (const r of Object.values(buttons)) expect(inside(r!, w, h)).toBe(true);
    if (logo) {
      expect(logo.height).toBeGreaterThanOrEqual(MIN_LOGO_PX);
      expect(logo.y + logo.height).toBeLessThan(top);
    }
    expect(logo === null).toBe(h < 300);
    // The title keeps it: its rows are three.
    expect(menuLayout('title', w, h).logo).not.toBeNull();
  });

  it.each<[number, number, number]>([...LOW, [568, 320, 56]])(
    'keeps the options’ logo clear of every highlighted button at %d × %d (spec 044 US2 AS4)',
    (w, h) => {
      const { logo, buttons } = menuLayout('options', w, h, true, false, false, undefined, true);
      const tilt = Math.sin((3 * Math.PI) / 180);
      for (const [id, r] of Object.entries(buttons) as [ButtonId, Rect][]) {
        expect(inside(r, w, h), id).toBe(true);
        expect(r.height).toBeGreaterThanOrEqual(MIN_BUTTON_PX);
        if (!logo) continue;
        const side = (r.height / 2) * tilt;
        const rise = highlightRise(r.width);
        const raised = {
          x: r.x - side,
          y: r.y - rise,
          width: r.width + 2 * side,
          height: r.height + rise,
        };
        expect(overlaps(raised, logo), id).toBe(false);
      }
      if (logo) expect(logo.height).toBeGreaterThanOrEqual(MIN_LOGO_PX);
    },
  );

  it.each<[number, number, number]>([...LOW, [568, 320, 56]])(
    'leaves the result’s texts their room at %d × %d',
    (w, h) => {
      for (const daily of [false, true]) {
        const layout = menuLayout('result', w, h, true, false, false, undefined, true, daily);
        const { panel, buttons, textPx, fontPx } = layout;
        const pad = layout.panelPad ?? PANEL_PAD_PX;
        // The heading, four rows, the new best and the achievement: 10.9 em and the padding.
        expect(panel!.height).toBeGreaterThanOrEqual(10.9 * textPx + 2 * pad);
        // A highlighted button stays under the panel's last line of text (spec 044 US3 AS1, AS2).
        const lastLine = panel!.y + panel!.height - pad;
        for (const r of Object.values(buttons)) {
          expect(r!.y - highlightRise(r!.width)).toBeGreaterThanOrEqual(lastLine);
        }
        const row = Object.entries(buttons) as [ButtonId, Rect][];
        expect(row.map(([id]) => id)).toEqual(
          daily ? ['raceAgain', 'invite', 'share', 'menu'] : ['raceAgain', 'invite', 'menu'],
        );
        // 568 × 320 is not one of spec 051's eleven sizes: four labels share its row at 14 px.
        expect(fontPx).toBeGreaterThanOrEqual(w === 568 ? 14 : 16);
        row.forEach(([id, r], i) => {
          expect(inside(r, w, h)).toBe(true);
          expect(r.y).toBe(row[0]![1].y);
          expect(r.y).toBeGreaterThanOrEqual(panel!.y + panel!.height);
          expect(Math.min(r.width, r.height)).toBeGreaterThanOrEqual(MIN_BUTTON_PX);
          if (i > 0) expect(r.x - row[i - 1]![1].x - row[i - 1]![1].width).toBeGreaterThan(8);
          for (const label of labelsOf(id)) expect(fits(label, r, fontPx), label).toBe(true);
        });
        // The row spans the panel and, on the lowest screens, the reason's column (spec 050).
        const last = row.at(-1)![1];
        const end = layout.side ?? panel!;
        expect(Math.abs(last.x + last.width - end.x - end.width)).toBeLessThanOrEqual(1);
      }
    },
  );

  it('keeps the two rows of the result’s buttons where the texts have their room', () => {
    // Spec 050: 740 × 360 and 844 × 390 take one row for the reason and the tip.
    for (const [w, h] of [
      [1280, 720],
      [1024, 768],
      [390, 664],
    ] as const) {
      const { panel, buttons } = menuLayout('result', w, h);
      expect(buttons.menu!.y).toBeGreaterThan(buttons.raceAgain!.y);
      expect(panel!.height).toBeGreaterThanOrEqual(PANEL_LINES * 16 + 2 * PANEL_PAD_PX);
    }
  });
});

describe('a highlighted button (spec 046)', () => {
  /**
   * The window sizes of SC-001, with a digest of every screen's resting layout in v0.32.2 but the
   * standings; the landscape windows whose result spec 050 lays out anew (one row of buttons, or the
   * reason's column beside the rows) have the digest of that; spec 051 added "Invite a friend" to the
   * three result screens, so those windows have the digest of that too; spec 052 added the 31st
   * achievement and its third column on wide screens, so every digest is that of the list with them;
   * spec 053 lays the car screen out anew (its line under the name), so it is left out and every
   * digest is that of `main` before spec 053 without it.
   */
  const WINDOWS: [number, number, string][] = [
    [320, 568, 'ff29486a'],
    [360, 640, '575f14f7'],
    [390, 664, '658ca231'],
    [393, 659, 'c02dbf04'],
    [390, 844, '6cb1771a'],
    [412, 732, '5e0ecaef'],
    [640, 280, 'c5a3cad7'],
    [667, 331, '41d0752c'],
    [740, 280, 'dfd46795'],
    [740, 360, '08651579'],
    [768, 1024, 'b9e40282'],
    [800, 280, '23dc7c52'],
    [844, 390, 'fb0b2fc6'],
    [932, 430, '43eb6bbe'],
    [1024, 768, 'dd0a6f08'],
    [1280, 720, '7e7e9050'],
    [1920, 1080, 'c3a9944e'],
  ];
  /** Each menu screen, with `menuLayout`'s touch, online, open, area, fullScreen and daily. */
  const CASES: [string, MenuScreen, [boolean, boolean, boolean, undefined, boolean, boolean]][] = [
    ...SCREENS.map((screen): (typeof CASES)[number] => [
      screen,
      screen,
      [true, false, false, undefined, false, false],
    ]),
    ['options without touch', 'options', [false, false, false, undefined, false, false]],
    ['options with full screen', 'options', [true, false, false, undefined, true, false]],
    ['the race of the day’s result', 'result', [true, false, false, undefined, false, true]],
    ['the standings', 'result', [true, true, false, undefined, false, false]],
    ['the open room’s standings', 'result', [true, true, true, undefined, false, false]],
  ];
  const layouts = (w: number, h: number) =>
    CASES.map(([name, screen, options]) => ({ name, ...menuLayout(screen, w, h, ...options) }));
  const buttonsIn = (layout: MenuLayout) => Object.entries(layout.buttons) as [ButtonId, Rect][];

  /** The box around a button as drawn highlighted: turned about its centre and lifted. */
  const litBox = (layout: MenuLayout, id: ButtonId): Rect => {
    const r = layout.buttons[id]!;
    const { liftPx, tiltDeg } = buttonPose({
      index: 0,
      sinceOpenMs: 5000,
      sinceHighlightMs: 1000,
      sincePressMs: null,
      leavingMs: null,
      reducedMotion: false,
      highlightShare: highlightShare(r.width, roomAbove(layout, id)),
    });
    const turn = (Math.abs(tiltDeg) * Math.PI) / 180;
    const width = r.width * Math.cos(turn) + r.height * Math.sin(turn);
    const height = r.width * Math.sin(turn) + r.height * Math.cos(turn);
    const x = r.x + (r.width - width) / 2;
    return { x, y: r.y + (r.height - height) / 2 - liftPx, width, height };
  };

  it.each(WINDOWS)(
    'stays 2 px clear of what is above it and over nothing on every screen at %d × %d',
    (w, h) => {
      for (const layout of layouts(w, h)) {
        const { buttons, panel, volume, logo, best, note } = layout;
        const drawn = Object.entries({ ...buttons, panel, volume, logo, best, note });
        for (const [id, r] of buttonsIn(layout)) {
          const lit = litBox(layout, id);
          for (const [other, o] of drawn) {
            if (!o || other === id) continue;
            const pair = `${layout.name}: ${id}, ${other}`;
            expect(overlaps(lit, o), pair).toBe(false);
            const bottom = o.y + o.height;
            if (bottom <= r.y && o.x < r.x + r.width && r.x < o.x + o.width)
              expect(lit.y - bottom, pair).toBeGreaterThanOrEqual(HIGHLIGHT_CLEAR_PX);
          }
        }
      }
    },
  );

  it.each(WINDOWS)('keeps its whole lift and tilt with room above it at %d × %d', (w, h) => {
    for (const layout of layouts(w, h))
      for (const [id, r] of buttonsIn(layout)) {
        const room = roomAbove(layout, id);
        const alone = ['first', 'pause', 'giveUp'].includes(layout.name);
        if (alone || room >= highlightRise(r.width) + HIGHLIGHT_CLEAR_PX + 0.1)
          expect(highlightShare(r.width, room), `${layout.name}: ${id}`).toBe(1);
      }
  });

  it.each(WINDOWS)('changes nothing at rest at %d × %d (FR-004)', (w, h, digest) => {
    // The achievements' list is its own layout's; v0.32.2 did not repeat it as the menu's panel.
    const list = achievementsLayout(w, h, { left: 0, top: 0, right: w, bottom: h });
    // Spec 047 lays the standings out anew (tests/ui/online-layout.test.ts), and spec 053 the car
    // screen (its line under the name, tested below), so they are left out.
    const rest = layouts(w, h)
      .filter((l) => !l.name.includes('standings') && !l.name.startsWith('car'))
      .map((l) => (l.name === 'achievements' ? { ...l, panel: null } : l));
    // FNV-1a over the layouts as text.
    let hash = 0x811c9dc5;
    for (const char of JSON.stringify([rest, list]))
      hash = Math.imul(hash ^ char.charCodeAt(0), 0x01000193);
    expect((hash >>> 0).toString(16).padStart(8, '0')).toBe(digest);
  });
});
