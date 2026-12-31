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
 * The small word list, in English and Portuguese, folded (lower case, no accents). These words are
 * found anywhere in the nickname, spaces left out: no common name holds them.
 */
const ANYWHERE: readonly string[] = [
  // English
  'fuck',
  'bitch',
  'pussy',
  'whore',
  'bastard',
  'hitler',
  'nigger',
  'nigga',
  'faggot',
  'retard',
  'bullshit',
  'shithead',
  'dickhead',
  // Portuguese
  'caralho',
  'buceta',
  'boceta',
  'fodase',
  'sefoder',
  'cacete',
  'piroca',
  'xoxota',
  'arrombad',
  'daputa',
  'putaque',
  'putaria',
];

/**
 * These are found only as whole words, since real names hold them ("Fagundes", "Hancock", "Nazir",
 * "Deputado", "Yoshito", "Babacar"). Digits and spaces end a word, and a word may be spelled with
 * spaces ("p u t a").
 */
const WHOLE: ReadonlySet<string> = new Set([
  // English
  'shit',
  'shits',
  'cunt',
  'cunts',
  'dick',
  'dicks',
  'cock',
  'cocks',
  'slut',
  'sluts',
  'nazi',
  'nazis',
  'rape',
  'fag',
  'fags',
  // Portuguese
  'porra',
  'merda',
  'merdas',
  'puta',
  'putas',
  'viado',
  'viados',
  'foder',
  'corno',
  'cornos',
  'babaca',
  'babacas',
  'otario',
  'otarios',
]);

/** The nickname folded for the list: NFD without combining marks, lower case. */
export function foldNickname(name: string): string {
  return name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

export function isOffensive(name: string): boolean {
  const folded = foldNickname(name);
  const joined = folded.replace(/\s+/g, '');
  if (ANYWHERE.some((word) => joined.includes(word))) return true;
  // Every run of whole words, joined, so a listed word split by spaces is found too.
  const words = folded.split(/[^\p{L}]+/u).filter((word) => word !== '');
  return words.some((_, from) => {
    let run = '';
    return words.slice(from).some((word) => WHOLE.has((run += word)));
  });
}

/**
 * The name of seat `number` as the viewer in seat `viewer` sees it: the relay's shown `name` (spec
 * 051 FR-007, the typed nickname with a number when repeated), their own always, another one swapped
 * for `driverLabel` ("Driver {n}") when the typed nickname or the shown name holds a listed word (a
 * cut name can make one).
 */
export function shownNickname(
  nickname: string,
  number: number,
  viewer: number | null,
  driverLabel: string,
  name: string = nickname,
): string {
  if (number === viewer) return name;
  if (!isOffensive(nickname) && !isOffensive(name)) return name;
  return driverLabel.replace('{n}', String(number));
}
