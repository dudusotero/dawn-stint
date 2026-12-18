import { describe, expect, it } from 'vitest';
import {
  isOffensive,
  isValidNickname,
  normalizeNickname,
  shownNickname,
} from '../../src/net/nickname';

const valid = (raw: string) => isValidNickname(normalizeNickname(raw));

describe('the nickname rule (spec 013 FR-001, SC-001)', () => {
  it('accepts letters of any alphabet, digits and single spaces, 1 to 12 characters', () => {
    expect(valid('Ana')).toBe(true);
    expect(valid('João 2')).toBe(true);
    expect(valid('Abcdefghijkl')).toBe(true);
    expect(valid('  Ana  ')).toBe(true);
    expect(valid('Ελένη')).toBe(true);
  });

  it('refuses empty, 13 characters, punctuation and two spaces in a row', () => {
    expect(valid('')).toBe(false);
    expect(valid('   ')).toBe(false);
    expect(valid('Abcdefghijklm')).toBe(false);
    expect(valid('Ana!')).toBe(false);
    expect(valid('a.b')).toBe(false);
    expect(valid('Ana  Bia')).toBe(false);
  });

  it('counts a decomposed accent as one character after NFC', () => {
    const decomposed = 'Joa\u0303o';
    expect(decomposed.length).toBe(5);
    expect(normalizeNickname(decomposed)).toBe('João');
    expect(valid('Joa\u0303oJoa\u0303oJoa\u0303')).toBe(true);
  });
});

describe('the word list (spec 013 FR-002)', () => {
  it('matches without regard to case, accents or spaces', () => {
    expect(isOffensive('PORRA')).toBe(true);
    expect(isOffensive('p o r r a')).toBe(true);
    expect(isOffensive('Otário')).toBe(true);
    expect(isOffensive('Shit 2')).toBe(true);
    expect(isOffensive('Ana')).toBe(false);
  });

  it('matches listed words on their own, with digits or spelled with spaces', () => {
    for (const name of ['puta', 'P u t a', 'Pútà 2', 'Na Zi', 'FAG', 'dick1', 'A cock', 'viados'])
      expect(isOffensive(name), name).toBe(true);
    for (const name of ['FuckYou', 'f u ck', 'filhodaputa', 'xCARALHOx', 'Buceta2'])
      expect(isOffensive(name), name).toBe(true);
  });

  it('leaves real names that hold a listed word', () => {
    for (const name of [
      'Fagundes',
      'Hancock',
      'Nazir',
      'Deputado',
      'Dickson',
      'Draper',
      'Yoshito',
      'Babacar',
      'Cornock',
      'Notário',
      'Ana Nazir',
    ])
      expect(shownNickname(name, 2, 1, 'Driver {n}'), name).toBe(name);
  });

  it('shows "Driver N" to the others and the nickname to its owner', () => {
    expect(shownNickname('Merda 1', 2, 1, 'Driver {n}')).toBe('Driver 2');
    expect(shownNickname('Merda 1', 2, 1, 'Piloto {n}')).toBe('Piloto 2');
    expect(shownNickname('Merda 1', 2, 2, 'Driver {n}')).toBe('Merda 1');
    expect(shownNickname('Ana', 1, 2, 'Driver {n}')).toBe('Ana');
  });
});
