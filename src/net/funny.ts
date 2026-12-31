/**
 * The funny nicknames (spec 051 FR-006; research R8): drawn for the join view and for an invite
 * from a device with no saved nickname, from the list of the page's language. The randomness is
 * the caller's, so this stays a pure function.
 */
import type { Language } from '../ui/text';

export const FUNNY_NICKNAMES: Readonly<Record<Language, readonly string[]>> = {
  pt: [
    'Pé Pesado',
    'Sem Freio',
    'Zé Nitro',
    'Dá Licença',
    'Pisa Fundo',
    'Fura Fila',
    'Vó Veloz',
    'Tia Turbo',
    'Roda Presa',
    'Buzinaço',
    'Quase Bati',
    'No Vácuo',
  ],
  en: [
    'Lead Foot',
    'No Brakes',
    'Nitro Nan',
    'Big Skid',
    'Flat Tyre',
    'Honk Honk',
    'Turbo Gran',
    'Apex Ace',
    'Tyre Smoke',
    'Wrong Lane',
    'Almost Hit',
    'Slipstream',
  ],
};

/**
 * A funny nickname of `language`'s list other than `shown`, picked by `random` (a number in
 * [0, 1), `Math.random` on the page).
 */
export function drawFunny(language: Language, shown: string, random: () => number): string {
  const choices = FUNNY_NICKNAMES[language].filter((name) => name !== shown);
  const index = Math.min(choices.length - 1, Math.floor(random() * choices.length));
  return choices[Math.max(0, index)] as string;
}
