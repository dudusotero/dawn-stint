/**
 * Nicknames (spec 013 FR-001, FR-002; research R9): normalised to NFC and trimmed, then 1 to 12
 * code points of letters of any alphabet, digits and single spaces. The page and the relay use the
 * same functions. A nickname holding a word of the small list is shown to the others as
 * "Driver N" / "Piloto N"; a player always sees their own.
 */

export const NICKNAME_MAX = 12;

const NICKNAME = /^[\p{L}\p{N}]+( [\p{L}\p{N}]+)*$/u;

/** NFC, trimmed. */
export function normalizeNickname(raw: string): string {
  return raw.normalize('NFC').trim();
}

/** Whether `name` (already normalised) is a nickname the game accepts. */
export function isValidNickname(name: string): boolean {
  const length = [...name].length;
  return length >= 1 && length <= NICKNAME_MAX && NICKNAME.test(name);
}

/**
 * The small word list, in English and Portuguese, folded (lower case, no accents, no spaces). A
 * nickname whose folded form holds any of them is swapped for the others.
 */
const WORDS: readonly string[] = [
  // English
  'fuck',
  'shit',
  'bitch',
  'cunt',
  'dick',
  'cock',
  'pussy',
  'whore',
  'slut',
  'bastard',
  'nazi',
  'hitler',
  'rape',
  'nigg',
  'fag',
  'retard',
  // Portuguese
  'porra',
  'caralho',
  'merda',
  'puta',
  'buceta',
  'boceta',
  'viado',
  'foder',
  'fodase',
  'cacete',
  'piroca',
  'xoxota',
  'arrombad',
  'corno',
  'babaca',
  'otario',
];

/** The nickname folded for the list: NFD without combining marks, lower case, no spaces. */
export function foldNickname(name: string): string {
  return name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, '');
}

export function isOffensive(name: string): boolean {
  const folded = foldNickname(name);
  return WORDS.some((word) => folded.includes(word));
}

/**
 * The nickname of seat `number` as the viewer in seat `viewer` sees it: their own always as typed,
 * another one swapped for `driverLabel` ("Driver {n}") when it holds a listed word.
 */
export function shownNickname(
  nickname: string,
  number: number,
  viewer: number | null,
  driverLabel: string,
): string {
  if (number === viewer || !isOffensive(nickname)) return nickname;
  return driverLabel.replace('{n}', String(number));
}
