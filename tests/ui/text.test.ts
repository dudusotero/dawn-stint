import { describe, expect, it } from 'vitest';
import { QUICK_COUNT } from '../../src/net/quick';
import {
  LANGUAGES,
  QUICK_TEXT,
  TEXT,
  lobbyLineShown,
  lobbyLineTexts,
  pickLanguage,
} from '../../src/ui/text';

describe('pickLanguage', () => {
  it('picks Portuguese when the first browser language is Portuguese', () => {
    expect(pickLanguage(['pt-BR', 'en-US'])).toBe('pt');
    expect(pickLanguage(['pt'])).toBe('pt');
    expect(pickLanguage(['PT-pt'])).toBe('pt');
  });

  it('picks English for every other first language', () => {
    expect(pickLanguage(['en-US', 'pt-BR'])).toBe('en');
    expect(pickLanguage(['es-AR'])).toBe('en');
    expect(pickLanguage(['ptx'])).toBe('en');
    expect(pickLanguage([])).toBe('en');
  });
});

describe('TEXT', () => {
  it('has every string in every language', () => {
    const keys = Object.keys(TEXT.en).sort();
    for (const language of LANGUAGES) {
      expect(Object.keys(TEXT[language]).sort()).toEqual(keys);
      for (const value of Object.values(TEXT[language])) {
        expect(value.trim()).not.toBe('');
      }
    }
  });

  it('says what the car choice changes in both languages (spec 053 FR-007)', () => {
    expect(TEXT.en.carNote).toBe('Only the look and the engine sound change');
    expect(TEXT.pt.carNote).toBe('Muda só o visual e o som do motor');
  });

  it('names the touch brake and its side in both languages (spec 006)', () => {
    expect([TEXT.en.brake, TEXT.en.brakeLeft, TEXT.en.brakeRight]).toEqual([
      'Brake',
      'Brake: left',
      'Brake: right',
    ]);
    expect([TEXT.pt.brake, TEXT.pt.brakeLeft, TEXT.pt.brakeRight]).toEqual([
      'Freio',
      'Freio: esquerda',
      'Freio: direita',
    ]);
  });

  it('has the eight quick messages in every language, short enough to draw (spec 015 FR-005)', () => {
    for (const language of LANGUAGES) {
      expect(QUICK_TEXT[language]).toHaveLength(QUICK_COUNT);
      for (const message of QUICK_TEXT[language]) {
        expect(message.trim()).not.toBe('');
        expect(message.length).toBeLessThanOrEqual(16);
      }
    }
    expect([QUICK_TEXT.en[7], QUICK_TEXT.pt[7]]).toEqual(['Good luck!', 'Boa sorte!']);
  });

  it('has the no-WebGL message in every language', () => {
    for (const language of LANGUAGES) {
      expect(TEXT[language].noWebGL.trim()).not.toBe('');
    }
    expect(TEXT.pt.noWebGL).not.toBe(TEXT.en.noWebGL);
  });

  it('labels the scoreboard in each language', () => {
    expect(TEXT.en.overtakes).toBe('Overtakes');
    expect(TEXT.pt.overtakes).toBe('Ultrapassagens');
  });

  it('names each language in itself', () => {
    expect(TEXT.en.languageName).toBe('English');
    expect(TEXT.pt.languageName).toBe('Português');
  });
});

describe('spec 051 slice 1 strings', () => {
  const expected: Record<string, { en: string; pt: string }> = {
    invite: { en: 'Invite a friend', pt: 'Chamar um amigo' },
    inviteLines: { en: 'Invite a\nfriend', pt: 'Chamar um\namigo' },
    inviteMessage: {
      en: 'Race me in Dawn Stint 🏁 Room {code}: {link}',
      pt: 'Corre comigo no Dawn Stint 🏁 Sala {code}: {link}',
    },
    linkCopied: { en: 'Link copied', pt: 'Link copiado' },
    copied: { en: 'Copied', pt: 'Copiado' },
    notShared: { en: 'Not shared', pt: 'Não enviado' },
    shareLink: { en: 'Share the link', pt: 'Compartilhar o link' },
    connecting: { en: 'Connecting…', pt: 'Conectando…' },
    unreachable: {
      en: 'Cannot reach the room, trying again…',
      pt: 'Sem conexão com a sala, tentando de novo…',
    },
    aloneAgain: {
      en: 'Nobody else is here yet: keep this page open or share the link',
      pt: 'Ainda não tem mais ninguém aqui: deixe esta página aberta ou mande o link',
    },
    roomHeading: { en: 'Room {code}', pt: 'Sala {code}' },
    drawNickname: { en: 'Draw another nickname', pt: 'Sortear outro apelido' },
    join: { en: 'Join', pt: 'Entrar' },
    roomFull: { en: 'This room is full', pt: 'Esta sala está cheia' },
    noRoom: { en: 'No room has that code', pt: 'Nenhuma sala tem esse código' },
    driver: { en: 'Driver {n}', pt: 'Piloto {n}' },
  };

  for (const [key, want] of Object.entries(expected)) {
    it(`"${key}" reads exactly as the spec says in both languages`, () => {
      expect((TEXT.en as unknown as Record<string, string>)[key]).toBe(want.en);
      expect((TEXT.pt as unknown as Record<string, string>)[key]).toBe(want.pt);
    });
  }
});

describe('the lobby line’s texts (spec 051, issue #212 point 2)', () => {
  it('hold every text the line can show, so it keeps the height of the longest', () => {
    for (const language of LANGUAGES) {
      const text = TEXT[language];
      expect(lobbyLineTexts(text)).toEqual(
        expect.arrayContaining([
          text.aloneAgain,
          text.waitPlayers,
          text.waitHost,
          text.linkCopied,
          text.notShared,
          text.unreachable,
          text.waitRacing,
          text.nextRace,
        ]),
      );
    }
  });

  it('take room only while the line has a text: with nothing to say, none', () => {
    expect(lobbyLineShown('')).toBe(false);
    for (const language of LANGUAGES)
      for (const line of lobbyLineTexts(TEXT[language])) expect(lobbyLineShown(line)).toBe(true);
  });
});
