/** Every player-facing string, in each language the game speaks (constitution, Technical Constraints). */
export const LANGUAGES = ['en', 'pt'] as const;
export type Language = (typeof LANGUAGES)[number];

export interface Text {
  readonly gameName: string;
  /** Shown instead of the scene when the browser offers no WebGL2 (spec US3, FR-008). */
  readonly noWebGL: string;
  /** The first screen's one button. */
  readonly start: string;
  readonly play: string;
  readonly options: string;
  readonly back: string;
  /** The volume's label; `{value}` is replaced by the volume in percent. */
  readonly volume: string;
  /** The names of the − and + volume buttons (drawn as − and +). */
  readonly volumeDown: string;
  readonly volumeUp: string;
  /** The mute button's two labels: the sound is on, the sound is off. */
  readonly soundOn: string;
  readonly soundOff: string;
  /** The language's own name; the language button shows the other language's. */
  readonly languageName: string;
  /** The scoreboard's label over the count of overtakes. */
  readonly overtakes: string;
  /** The touch brake button's label (spec 006). */
  readonly brake: string;
  /** The sides button's two labels: the brake on the left, the brake on the right. */
  readonly brakeLeft: string;
  readonly brakeRight: string;
}

export const TEXT: Readonly<Record<Language, Text>> = {
  en: {
    gameName: 'Dawn Stint',
    noWebGL:
      'Dawn Stint needs 3D graphics (WebGL), and this browser does not offer them. Try another browser or turn on hardware acceleration.',
    start: 'Start',
    play: 'Play',
    options: 'Options',
    back: 'Back',
    volume: 'Volume {value}%',
    volumeDown: 'Volume down',
    volumeUp: 'Volume up',
    soundOn: 'Sound on',
    soundOff: 'Sound off',
    languageName: 'English',
    overtakes: 'Overtakes',
    brake: 'Brake',
    brakeLeft: 'Brake: left',
    brakeRight: 'Brake: right',
  },
  pt: {
    gameName: 'Dawn Stint',
    noWebGL:
      'Dawn Stint precisa de gráficos 3D (WebGL), e este navegador não os oferece. Tente outro navegador ou ative a aceleração de hardware.',
    start: 'Começar',
    play: 'Jogar',
    options: 'Opções',
    back: 'Voltar',
    volume: 'Volume {value}%',
    volumeDown: 'Diminuir o volume',
    volumeUp: 'Aumentar o volume',
    soundOn: 'Som ligado',
    soundOff: 'Som desligado',
    languageName: 'Português',
    overtakes: 'Ultrapassagens',
    brake: 'Freio',
    brakeLeft: 'Freio: esquerda',
    brakeRight: 'Freio: direita',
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
