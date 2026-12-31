/**
 * The funny nicknames (spec 051 FR-006; research R8): drawn for the join view and for an invite
 * from a device with no saved nickname, from the list of the page's language. The randomness is
 * the caller's, so this stays a pure function.
 */
import type { Language } from '../ui/text';

export const FUNNY_NICKNAMES: Readonly<Record<Language, readonly string[]>> = {
  pt: [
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
  ],
  en: [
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
