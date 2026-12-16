/** Every player-facing string, in each language the game speaks (constitution, Technical Constraints). */
export const LANGUAGES = ['en', 'pt'] as const;
export type Language = (typeof LANGUAGES)[number];

export interface Text {
  readonly gameName: string;
  readonly titleNote: string;
  /** Shown instead of the scene when the browser offers no WebGL2 (spec US3, FR-008). */
  readonly noWebGL: string;
}

export const TEXT: Readonly<Record<Language, Text>> = {
  en: {
    gameName: 'Dawn Stint',
    titleNote: 'The race is being built.',
    noWebGL:
      'Dawn Stint needs 3D graphics (WebGL), and this browser does not offer them. Try another browser or turn on hardware acceleration.',
  },
  pt: {
    gameName: 'Dawn Stint',
    titleNote: 'A corrida está sendo construída.',
    noWebGL:
      'Dawn Stint precisa de gráficos 3D (WebGL), e este navegador não os oferece. Tente outro navegador ou ative a aceleração de hardware.',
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
