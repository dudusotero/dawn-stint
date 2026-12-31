import { describe, expect, it } from 'vitest';
import { FUNNY_NICKNAMES } from '../../src/net/funny';
import {
  JOIN_FOCUS,
  canJoin,
  drawAgain,
  joinViewHeight,
  openJoin,
  typedIn,
} from '../../src/ui/join-view';
import { LANGUAGES, TEXT } from '../../src/ui/text';

describe('the join view (spec 051 FR-004, SC-001)', () => {
  it('opens with a funny nickname on a new device and the saved one elsewhere, Join focused', () => {
    const fresh = openJoin('NUSM', '', 'pt', () => 0.4);
    expect(fresh.source).toBe('funny');
    expect(FUNNY_NICKNAMES.pt).toContain(fresh.nickname);
    expect(openJoin('NUSM', 'Bia', 'en', () => 0.4)).toEqual({
      code: 'NUSM',
      nickname: 'Bia',
      source: 'saved',
      draws: 0,
    });
    expect(JOIN_FOCUS).toBe('join');
  });

  it('a draw replaces the nickname with another funny one, never the one shown', () => {
    let view = openJoin('NUSM', 'Bia', 'en', () => 0);
    for (const r of [0, 0.3, 0.6, 0.99]) {
      const next = drawAgain(view, 'en', () => r);
      expect(next.nickname).not.toBe(view.nickname);
      expect(FUNNY_NICKNAMES.en).toContain(next.nickname);
      expect([next.source, next.draws]).toEqual(['funny', view.draws + 1]);
      view = next;
    }
  });

  it('an invalid nickname disables Join', () => {
    const view = openJoin('NUSM', 'Bia', 'en', () => 0);
    expect(canJoin(view)).toBe(true);
    expect(canJoin(typedIn(view, 'Bia  Bia'))).toBe(false);
    expect(canJoin(typedIn(view, ''))).toBe(false);
    expect(typedIn(view, 'Caio').source).toBe('typed');
  });

  it('has its texts in both languages', () => {
    expect([TEXT.en.roomHeading, TEXT.pt.roomHeading]).toEqual(['Room {code}', 'Sala {code}']);
    expect([TEXT.en.join, TEXT.pt.join]).toEqual(['Join', 'Entrar']);
    expect([TEXT.en.drawNickname, TEXT.pt.drawNickname]).toEqual([
      'Draw another nickname',
      'Sortear outro apelido',
    ]);
    expect([TEXT.en.aloneAgain, TEXT.pt.aloneAgain]).toEqual([
      'Nobody else is here yet: keep this page open or share the link',
      'Ainda não tem mais ninguém aqui: deixe esta página aberta ou mande o link',
    ]);
    expect([TEXT.en.connecting, TEXT.pt.connecting]).toEqual(['Connecting…', 'Conectando…']);
  });
});

describe('the join view fits whole at the eleven sizes (spec 051 SC-004, review of PR #230)', () => {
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
  /** The online screen's 12 px padding on each side; the panel is at most 420 px wide. */
  const room = (w: number, h: number) => ({ width: Math.min(420, w - 24), height: h - 24 });
  /** Barlow Condensed averages under 0.45 em a character (the hint keeps one line at 360 px on the build). */
  const EM_PER_CHAR = 0.45;

  it.each(SIZES)('at %d × %d, in both languages, with and without the hint', (w, h) => {
    const panel = room(w, h);
    for (const hint of [false, true])
      expect(joinViewHeight(h, hint)).toBeLessThanOrEqual(panel.height);
    for (const language of LANGUAGES) {
      const text = TEXT[language];
      const inner = panel.width - 36;
      // The heading and the hint each keep to one line, as the heights count them.
      expect(
        [...text.roomHeading.replace('{code}', 'WWWW')].length * EM_PER_CHAR * 18 * 1.6,
      ).toBeLessThanOrEqual(inner);
      expect([...text.nicknameHint].length * EM_PER_CHAR * 18 * 0.85).toBeLessThanOrEqual(inner);
    }
  });

  it('matches the build’s measures: 281 and 309 px, 224 and 246 px sideways', () => {
    expect(joinViewHeight(664, false)).toBe(281);
    expect(joinViewHeight(664, true)).toBe(309);
    expect(joinViewHeight(280, false)).toBe(224);
    expect(joinViewHeight(280, true)).toBe(246);
  });
});
