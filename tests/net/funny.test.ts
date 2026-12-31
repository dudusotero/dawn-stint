import { describe, expect, it } from 'vitest';
import { FUNNY_NICKNAMES, drawFunny } from '../../src/net/funny';
import { isOffensive, isValidNickname, normalizeNickname } from '../../src/net/nickname';

describe('the funny nicknames (spec 051 FR-006, SC-001)', () => {
  it('are exactly the owner’s 24', () => {
    expect(FUNNY_NICKNAMES.pt).toEqual([
      'Pé de Chumbo',
      'Sem Freio',
      'Zé Nitro',
      'Rei da Curva',
      'Pisa Fundo',
      'Fura Fila',
      'Vó Veloz',
      'Tia do Turbo',
      'Roda Presa',
      'Dona Buzina',
      'Quase Bati',
      'Só no Vácuo',
    ]);
    expect(FUNNY_NICKNAMES.en).toEqual([
      'Lead Foot',
      'No Brakes',
      'Nitro Nan',
      'Late Braker',
      'Loose Wheel',
      'Honk Honk',
      'Fast Granny',
      'Apex Hunter',
      'Tyre Smoke',
      'Wrong Lane',
      'Almost Hit',
      'Slipstream',
    ]);
  });

  it('each passes the nickname rule and is not offensive', () => {
    for (const name of [...FUNNY_NICKNAMES.pt, ...FUNNY_NICKNAMES.en]) {
      expect(normalizeNickname(name), name).toBe(name);
      expect(isValidNickname(name), name).toBe(true);
      expect(isOffensive(name), name).toBe(false);
    }
  });

  it('a draw is from the page’s language and never the nickname shown', () => {
    for (const language of ['en', 'pt'] as const) {
      const list = FUNNY_NICKNAMES[language];
      for (const shown of list) {
        for (const r of [0, 0.25, 0.5, 0.75, 0.999999]) {
          const drawn = drawFunny(language, shown, () => r);
          expect(drawn).not.toBe(shown);
          expect(list).toContain(drawn);
        }
      }
      // Every other name can come out.
      const seen = new Set(list.map((_, i) => drawFunny(language, list[0]!, () => i / 11)));
      expect(seen.size).toBe(11);
    }
  });
});
