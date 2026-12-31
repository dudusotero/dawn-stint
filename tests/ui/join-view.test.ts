import { describe, expect, it } from 'vitest';
import { FUNNY_NICKNAMES } from '../../src/net/funny';
import { JOIN_FOCUS, canJoin, drawAgain, openJoin, typedIn } from '../../src/ui/join-view';
import { TEXT } from '../../src/ui/text';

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
