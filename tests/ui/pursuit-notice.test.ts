/**
 * Spec 050 SC-001 (FR-001, FR-002) and US1 scenarios 1, 2, 5 and 6: "Police! Don't crash: {s}"
 * from the hit tick, the seconds rounded up, "You got away!" on the end tick for 180 ticks, none on
 * a race busted on it; the box's width the same for every second; the fade never with Reduce
 * effects; and at the eleven sizes, keys and touch with the brake on each side, both languages,
 * the notice and a fine notice or "Radar: OK" in its second place shown together, clear of each
 * other, the car's sweep, the scoreboard, the touch buttons, an achievement's notice, the radar
 * warning and a first race's steer or brake tip, placed in `main.ts`'s order since #211: the main
 * notice first (beside the scoreboard, else in the sky's first line on an upright screen), then the
 * second, the warning, the tip and the achievement's notice, each clear of those before it; at the
 * small upright phones no notice stands over the road ahead. The road, the horizon, the sweep and
 * the boards are measured on the production build (`tests/ui/fixtures/online-lines-screens.json`).
 */
import { describe, expect, it } from 'vitest';
import type { Fine, TrapPass } from '../../src/core/police';
import { awardLayout } from '../../src/ui/award';
import {
  FINE_FONT_PX,
  FINE_HEIGHT_PX,
  OK_FONT_PX,
  SKY_TOP_PX,
  mainNoticePlace,
  noticeEntering,
  policeNotices,
  pursuitSeconds,
  secondNoticePlace,
} from '../../src/ui/fine-layout';
import { radarSignLayout, type Disc } from '../../src/ui/radar-sign-layout';
import type { Rect } from '../../src/ui/menu-layout';
import { menuButtonLayout, quickButtonLayout, raceMenuLayout } from '../../src/ui/online-layout';
import { startLayout } from '../../src/ui/start-layout';
import { LANGUAGES, TEXT, type Language } from '../../src/ui/text';
import { tipContent, type TipForm } from '../../src/ui/tips';
import { brakeRect, nitroRect, plainArea, type Box } from '../../src/ui/touch-layout';
import screens from './fixtures/online-lines-screens.json';

const pursuit = { vehicleId: 7, start: 1235, end: 2135 };
const source = (lastFine: Fine | null = null, lastPass: TrapPass | null = null) => ({
  lastFine,
  lastPass,
  pursuit,
});

describe('the pursuit notice (FR-001)', () => {
  it('counts the seconds down from the hit tick, then says "You got away!"', () => {
    const at = (tick: number, result: { endTick: number } | null = null) =>
      policeNotices(source(), result, tick).main;
    expect(at(1234)).toBeNull();
    expect(at(1235)).toEqual({ kind: 'pursuit', seconds: 15, ticksLeft: 900 });
    expect(at(1294)).toMatchObject({ kind: 'pursuit', seconds: 15 });
    expect(at(1295)).toMatchObject({ kind: 'pursuit', seconds: 14 });
    expect(at(2075)).toMatchObject({ kind: 'pursuit', seconds: 1 });
    expect(at(2134)).toMatchObject({ kind: 'pursuit', seconds: 1 });
    expect(at(2135)).toEqual({ kind: 'getaway', ticksLeft: 180 });
    expect(at(2314)).toEqual({ kind: 'getaway', ticksLeft: 1 });
    expect(at(2315)).toBeNull();
    // A bust on the end tick: no getaway; a bust before it: the notice goes on that tick.
    expect(at(2135, { endTick: 2135 })).toBeNull();
    expect(at(1700, { endTick: 1700 })).toBeNull();
    expect(pursuitSeconds(pursuit, 1235)).toBe(15);
  });

  it('puts a fine notice or "Radar: OK" in the second place during the pursuit', () => {
    const fine = { tick: 1500, roadDay: 2, added: 10, shown: 160 };
    const pass = { tick: 1600, roadDay: 2, shown: 110, top: 115, reward: 1 } as TrapPass;
    expect(policeNotices(source(fine), null, 1550)).toEqual({
      main: { kind: 'pursuit', seconds: 10, ticksLeft: 585 },
      second: { kind: 'fine', ticksLeft: 130 },
    });
    expect(policeNotices(source(fine, pass), null, 1650).second).toEqual({
      kind: 'ok',
      ticksLeft: 70,
    });
    // Outside the pursuit, spec 028's newest in the one place.
    const late = { tick: 2200, roadDay: 2, added: 10, shown: 160 };
    expect(policeNotices(source(late), null, 2250)).toEqual({
      main: { kind: 'fine', ticksLeft: 130 },
      second: null,
    });
  });

  it('keeps one box width: no second count is wider than "15", in each language', () => {
    for (const language of LANGUAGES) {
      const text = TEXT[language].pursuitNotice;
      const widest = text.replace('{s}', '15').length;
      for (let s = 1; s <= 15; s++)
        expect(text.replace('{s}', String(s)).length).toBeLessThanOrEqual(widest);
    }
  });

  it('fades in on its first frame, never with Reduce effects (US1-6)', () => {
    expect(noticeEntering(true, false)).toBe(true);
    expect(noticeEntering(false, false)).toBe(false);
    expect(noticeEntering(true, true)).toBe(false);
  });
});

type Screen = (typeof screens)['1280x720'];
const SIZES = Object.keys(screens);
const MODES = ['keys', 'touch-left', 'touch-right'] as const;
const toRect = (b: Box): Rect => ({
  x: b.left,
  y: b.top,
  width: b.right - b.left,
  height: b.bottom - b.top,
});
const overlap = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
/** The notice's width for `text` at `px`, generous for Barlow Condensed 800 italic. */
const widthOf = (text: string, px = FINE_FONT_PX): number =>
  Math.ceil((text.length * 0.45 * px + 28) * 1.05);

/** The small upright phones, where no place beside the board is clear (#211). */
const SMALL = ['360x640', '390x664', '393x659'];

describe('the pursuit notice among the race screen (SC-001, #211)', () => {
  it('covers the eleven sizes', () => expect(SIZES).toHaveLength(11));

  const cases = SIZES.flatMap((size) =>
    MODES.flatMap((mode) =>
      LANGUAGES.flatMap((language) =>
        (['steer', 'brake'] as const).flatMap((tip) =>
          (['none', 'sun'] as const).map((sky) => ({ size, mode, language, tip, sky })),
        ),
      ),
    ),
  );
  it.each(cases)('is clear at $size, $mode, $language, $tip tip, $sky in the sky', (c) => {
    const screen = (screens as Record<string, Screen>)[c.size]!;
    const [w, h] = c.size.split('x').map(Number) as [number, number];
    const touch = c.mode !== 'keys';
    const area = plainArea(w, h, screen.horizon, c.mode === 'touch-right' ? 'right' : 'left');
    const board = toRect((screen.boards as Record<string, Box>)[c.mode]!);
    const sweep = toRect(screen.sweep);
    const road = screen.road.map(([top, height, left, right]) => ({
      x: left!,
      y: top!,
      width: right! - left!,
      height: height!,
    }));
    // A sun in the sky left of the middle pushes the sky's notices aside.
    const discs: Disc[] = c.sky === 'sun' ? [{ x: w * 0.2, y: screen.horizon * 0.35, r: 14 }] : [];
    const buttons: Rect[] = [];
    if (touch) {
      const brake = brakeRect(area);
      const nitro = nitroRect(area);
      const panel = raceMenuLayout(area, []).panel;
      const quick = quickButtonLayout(area, [sweep, board, brake, nitro, panel]);
      buttons.push(
        brake,
        nitro,
        quick,
        menuButtonLayout(area, quick, [brake, panel, sweep, board]),
      );
    }
    const text = TEXT[c.language as Language];
    const mainWidth = Math.max(
      widthOf(text.pursuitNotice.replace('{s}', '15')),
      widthOf(text.gotAway),
    );
    // The pursuit's notice first (#211).
    const main = mainNoticePlace(area, mainWidth, sweep, board, buttons, discs);
    const skyLine = main.sky ? main.rect : null;
    // Then a fine notice or "Radar: OK" in the second place, clear of it.
    const second = secondNoticePlace(
      area,
      widthOf(text.radarOk, OK_FONT_PX),
      sweep,
      board,
      [...buttons, main.rect],
      discs,
      skyLine,
    );
    expect(second, 'a second place for the fine notice').not.toBeNull();
    // The radar warning under the sky's notice; a notice on the sky's second line takes its place,
    // as the photo does (spec 038 FR-003).
    const sign = second!.sky
      ? null
      : radarSignLayout({
          width: w,
          safe: area.safe,
          horizonY: area.horizonY,
          discs,
          under: skyLine,
        }).rect;
    const signs = sign ? [sign] : [];
    // The tip next, as `updateStart` places it, clear of the notices and the warning.
    const form: TipForm = touch ? 'touch' : 'keys';
    const content = tipContent(c.tip, form, c.language as Language, area.side);
    const placed = startLayout(
      {
        viewport: { width: w, height: h },
        safe: area.safe,
        horizonY: area.horizonY,
        discs,
        avoid: [...road, sweep, board, ...buttons, main.rect, second!.rect, ...signs],
        upper: sweep.y,
      },
      { count: false, tip: { id: c.tip, form, keys: content.keys } },
    );
    const tip = placed.tip;
    // Then an achievement's notice, clear of the notices and the tip, under the sky's notice.
    const award = awardLayout(
      area,
      262,
      sweep,
      board,
      [...buttons, main.rect, second!.rect, ...(tip ? [tip] : [])],
      discs,
      null,
      skyLine,
    );
    // An achievement's notice in the sky waits while a notice holds the sky's second line or the
    // warning shows (spec 041 plan D10, #211).
    const awards = award.where === 'sky' && (second!.sky || sign) ? [] : [award];
    const notices = [main.rect, second!.rect];
    for (const place of notices) {
      expect(place.height).toBe(FINE_HEIGHT_PX);
      expect(place.x).toBeGreaterThanOrEqual(area.safe.left);
      expect(place.x + place.width).toBeLessThanOrEqual(area.safe.right);
      expect(place.y + place.height).toBeLessThanOrEqual(area.safe.bottom);
      for (const other of [...buttons, sweep, board, ...awards, ...(tip ? [tip] : [])])
        expect(overlap(place, other), JSON.stringify({ place, other })).toBe(false);
    }
    expect(overlap(main.rect, second!.rect)).toBe(false);
    // The warning: clear of the notices, the tip, the board and a shown achievement's notice.
    for (const s of signs)
      for (const other of [...notices, board, ...awards, ...(tip ? [tip] : [])])
        expect(overlap(s, other), JSON.stringify({ s, other })).toBe(false);
    for (const a of awards) {
      if (tip) expect(overlap(tip, a), JSON.stringify({ tip, a })).toBe(false);
      expect(overlap(a, board)).toBe(false);
    }
    if (tip) expect(overlap(tip, board)).toBe(false);
    if (SMALL.includes(c.size)) {
      // The small upright phones: the main notice in the sky's first line, 8 px under the top, the
      // second beside the board or under it, and neither over the road ahead of the car.
      expect(main.sky).toBe(true);
      expect(main.rect.y).toBe(SKY_TOP_PX);
      if (second!.sky)
        expect(second!.rect.y).toBeGreaterThanOrEqual(main.rect.y + main.rect.height);
      expect(award.y).toBeGreaterThanOrEqual(main.rect.y + main.rect.height);
      for (const s of signs) expect(s.y).toBeGreaterThanOrEqual(main.rect.y + main.rect.height);
      expect(main.rect.y + main.rect.height).toBeLessThanOrEqual(screen.horizon);
      for (const place of notices)
        for (const band of road) expect(overlap(place, band)).toBe(false);
      for (const disc of discs) {
        const nx = Math.max(main.rect.x, Math.min(disc.x, main.rect.x + main.rect.width));
        const ny = Math.max(main.rect.y, Math.min(disc.y, main.rect.y + main.rect.height));
        expect(Math.hypot(disc.x - nx, disc.y - ny)).toBeGreaterThan(disc.r);
      }
    } else {
      // Every other size keeps the notice beside the scoreboard, below the horizon line.
      expect(main.sky).toBe(false);
      expect(main.rect.y).toBeGreaterThan(screen.horizon);
    }
  });
});
