/** Every player-facing string, in each language the game speaks (constitution, Technical Constraints). */
export const LANGUAGES = ['en', 'pt'] as const;
export type Language = (typeof LANGUAGES)[number];

export interface Text {
  readonly gameName: string;
  readonly titleNote: string;
}

export const TEXT: Readonly<Record<Language, Text>> = {
  en: {
    gameName: 'Dawn Stint',
    titleNote: 'The race is being built.',
  },
  pt: {
    gameName: 'Dawn Stint',
    titleNote: 'A corrida está sendo construída.',
  },
};

/**
 * The language of a first visit: Portuguese when the browser's first language is Portuguese,
 * English for every other one.
 */
export function pickLanguage(browserLanguages: readonly string[]): Language {
  const first = browserLanguages[0]?.toLowerCase() ?? '';
  return first === 'pt' || first.startsWith('pt-') ? 'pt' : 'en';
}
