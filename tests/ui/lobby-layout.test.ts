import { describe, expect, it } from 'vitest';
import {
  MIN_LINK_PX,
  buttonWidth,
  lobbyButtonsMoved,
  lobbyColumnWidth,
  lobbySideBySide,
  lobbyQuickHeights,
  lobbySideHeights,
  quickColumns,
} from '../../src/ui/lobby-layout';
import { standingsLayout } from '../../src/ui/online-layout';
import { LANGUAGES, QUICK_TEXT, TEXT } from '../../src/ui/text';

/** Spec 051 FR-001's eleven sizes. */
const STANDINGS_SIZES: [number, number][] = [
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

/** The phone held sideways under the browser's bars (issue #212's two comments of 2026-12-31). */
const SIDEWAYS: [number, number][] = [
  [844, 340],
  [740, 360],
  [667, 331],
  [844, 390],
  [800, 360],
  [640, 280],
  [800, 280],
  [740, 280],
];
const UNCHANGED: [number, number][] = [
  [1280, 720],
  [390, 664],
  [393, 659],
  [360, 640],
  [412, 732],
  [390, 844],
];

describe('the lobby on a phone held sideways (issue #212, the owner’s point of 2026-12-31)', () => {
  it('takes two columns sideways, one column upright and on a computer', () => {
    for (const [w, h] of SIDEWAYS) expect(lobbySideBySide(w, h), `${w}x${h}`).toBe(true);
    for (const [w, h] of UNCHANGED) expect(lobbySideBySide(w, h), `${w}x${h}`).toBe(false);
  });

  it.each(SIDEWAYS)(
    'at %i × %i, Start, the line on two lines and Leave in view with 1 to 4 players',
    (_w, height) => {
      for (let players = 1; players <= 4; players++) {
        for (const host of [true, false]) {
          for (const lineLines of [0, 1, 2]) {
            const sizes = lobbySideHeights({ height, players, host, lineLines });
            const label = `${players} players, host ${host}, ${lineLines} lines`;
            expect(sizes.players, label).toBeLessThanOrEqual(sizes.available);
            expect(sizes.room, label).toBeLessThanOrEqual(sizes.available);
          }
        }
      }
    },
  );

  it('with 8 players only the list would grow past the column, so only it scrolls', () => {
    const sizes = lobbySideHeights({ height: 340, players: 8, host: true, lineLines: 2 });
    expect(sizes.players).toBeGreaterThan(sizes.available);
    expect(sizes.room).toBeLessThanOrEqual(sizes.available);
  });
});

describe('the open list of messages in the sideways lobby (issue 212, the owner’s assistant)', () => {
  it.each(SIDEWAYS)(
    'at %i × %i the button and all eight messages fit the room’s column in both languages',
    (width, height) => {
      for (const language of LANGUAGES) {
        const sizes = lobbyQuickHeights(width, height, QUICK_TEXT[language]);
        expect(sizes.needed, language).toBeLessThanOrEqual(sizes.available);
        expect(sizes.fits, language).toBe(true);
      }
    },
  );

  it('takes three columns under 300 px of height, two above', () => {
    expect(quickColumns(280)).toBe(3);
    expect(quickColumns(300)).toBe(3);
    expect(quickColumns(331)).toBe(2);
    expect(quickColumns(390)).toBe(2);
  });
});

describe('the standings with the rematch count (spec 051 FR-005, SC-004, T040)', () => {
  /** Barlow Condensed 600's average letter, and the count's parts after the name, in ems. */
  const EM_PER_LETTER = 0.45;
  const fixedEms = (text: string) =>
    [...text].length * EM_PER_LETTER + 2 * 0.5 + 0.4 + 8 * 0.65 + 7 * 0.2;

  it.each(STANDINGS_SIZES)(
    'at %i × %i the count’s text after the name, its number and 8 marks fit beside the heading or under it',
    (width, height) => {
      for (const withSwitch of [false, true]) {
        const layout = standingsLayout(width, height, withSwitch);
        const innerEms = (layout.panel.width - 24) / layout.textPx;
        for (const language of LANGUAGES) {
          const after = TEXT[language].rematchCount.replace('{name}', '').replace('{s}', '');
          const needed = fixedEms(after);
          // Beside the heading the line has at least half the row (the name gives way first);
          // on two-line rows the whole row under the heading.
          const room = layout.form === 'two-line' ? innerEms : innerEms / 2;
          expect(needed, `${language}, ${layout.form}`).toBeLessThanOrEqual(room);
        }
      }
    },
  );
});

describe('the sideways lobby’s columns in both languages (issue 212, the PT measurement)', () => {
  it.each(SIDEWAYS)(
    'at %i × %i both columns are equal and every label fits its button',
    (width) => {
      const column = lobbyColumnWidth(width);
      for (const language of LANGUAGES) {
        const text = TEXT[language];
        // The link field gives way to Share, down to a useful width.
        expect(column - 8 - buttonWidth(text.shareLink), language).toBeGreaterThanOrEqual(
          MIN_LINK_PX,
        );
        for (const label of [text.openSwitch, text.messages]) {
          expect(buttonWidth(label), `${language} ${label}`).toBeLessThanOrEqual(column);
        }
        // Start (or a guest's Rematch) twice as wide as Leave, side by side.
        const leave = (column - 8) / 3;
        expect(buttonWidth(text.leave), language).toBeLessThanOrEqual(leave + 0.5);
        for (const label of [text.startRace, text.rematch]) {
          expect(buttonWidth(label), `${language} ${label}`).toBeLessThanOrEqual(2 * leave + 0.5);
        }
      }
    },
  );
});

describe('the lobby guard when Start or the line comes or goes (PR #232 review)', () => {
  const shape = (lineShown: boolean, startShown: boolean) => ({ lineShown, startShown });

  it('a guest’s Rematch appearing or going moves Leave, so the guard starts', () => {
    // A count starts: the line only changes its text, and Rematch takes Leave's place.
    expect(lobbyButtonsMoved(shape(true, false), shape(true, true))).toBe(true);
    // The count is cancelled: Rematch goes and Leave moves back up.
    expect(lobbyButtonsMoved(shape(true, true), shape(true, false))).toBe(true);
  });

  it('the line getting or losing its text moves them too', () => {
    expect(lobbyButtonsMoved(shape(false, true), shape(true, true))).toBe(true);
    expect(lobbyButtonsMoved(shape(true, true), shape(false, true))).toBe(true);
  });

  it('a frame that changes neither moves nothing', () => {
    expect(lobbyButtonsMoved(shape(true, true), shape(true, true))).toBe(false);
    expect(lobbyButtonsMoved(shape(false, false), shape(false, false))).toBe(false);
  });
});
