/**
 * Asset manifest: every visual, sound and typeface reaches the game through one of these keys, so a
 * finished model or sound can replace a placeholder later without touching game code (constitution II).
 */

// Vite's `?url` imports give the built file's hashed address without fetching anything at import:
// the theme is fetched only after the first press, the fonts when `src/ui/fonts.ts` registers them.
import titleThemeUrl from './audio/title-theme.mp3?url';
import displayFontUrl from './fonts/barlow-condensed/barlow-condensed-800-italic.woff2?url';
import textFontUrl from './fonts/barlow-condensed/barlow-condensed-600.woff2?url';

export type VisualKey =
  | 'car.player'
  | 'vehicle.car'
  | 'vehicle.van'
  | 'vehicle.truck'
  | 'scenery.tree'
  | 'scenery.rock'
  | 'road.barrier';

export type AssetSource =
  | {
      readonly kind: 'gltf';
      /** Relative to the public folder; the loader resolves it against `import.meta.env.BASE_URL`. */
      readonly url: string;
      /** Uniform scale applied to the model. */
      readonly scale: number;
    }
  | {
      /** Models of which each vehicle shows one; the render fits each to the rules' footprint. */
      readonly kind: 'gltf-set';
      /** Relative to the public folder, like `gltf`'s. */
      readonly urls: readonly string[];
    }
  | { readonly kind: 'code'; readonly builder: 'tree' | 'rock' | 'barrier' };

const CAR_KIT = 'models/kenney-car-kit/';

function gltfSet(...names: string[]): AssetSource {
  return Object.freeze({
    kind: 'gltf-set',
    urls: Object.freeze(names.map((name) => `${CAR_KIT}${name}.glb`)),
  });
}

export const ASSETS: Readonly<Record<VisualKey, AssetSource>> = Object.freeze({
  // Kenney Car Kit `sedan-sports` (CC0) is 1.3 m wide; 1.5 × 1.3 = 1.95 m, the core car width.
  'car.player': Object.freeze({
    kind: 'gltf',
    url: 'models/kenney-car-kit/sedan-sports.glb',
    scale: 1.5,
  }),
  // The traffic, from the same Kenney Car Kit (CC0); `delivery` and `delivery-flat` play the
  // truck (the kit's `truck` is a pickup).
  'vehicle.car': gltfSet('sedan', 'hatchback-sports', 'taxi', 'suv'),
  'vehicle.van': gltfSet('van'),
  'vehicle.truck': gltfSet('delivery', 'delivery-flat'),
  'scenery.tree': Object.freeze({ kind: 'code', builder: 'tree' }),
  'scenery.rock': Object.freeze({ kind: 'code', builder: 'rock' }),
  'road.barrier': Object.freeze({ kind: 'code', builder: 'barrier' }),
});

/** Every sound reaches the game through one of these keys (constitution II). */
export type SoundKey = 'sound.theme' | 'sound.highlight' | 'sound.press';

export interface SoundSource {
  readonly kind: 'audio';
  /** The file's address, or `null` for a cue that has no file yet (it is asked for and stays silent). */
  readonly url: string | null;
  /** Seconds where the loop starts and ends; an intro plays from 0 before `loopStart`. */
  readonly loopStart?: number;
  readonly loopEnd?: number;
}

export const SOUNDS: Readonly<Record<SoundKey, SoundSource>> = Object.freeze({
  // The title theme: an intro and a loop in one file (CLAUDE.md, Assets).
  'sound.theme': Object.freeze({
    kind: 'audio',
    url: titleThemeUrl,
    loopStart: 7.555,
    loopEnd: 60.4526,
  }),
  'sound.highlight': Object.freeze({ kind: 'audio', url: null }),
  'sound.press': Object.freeze({ kind: 'audio', url: null }),
});

/** Every typeface reaches the game through one of these keys. */
export type FontKey = 'font.display' | 'font.text';

export interface FontSource {
  readonly kind: 'font';
  readonly url: string;
  readonly family: 'Barlow Condensed';
  readonly weight: 600 | 800;
  readonly style: 'normal' | 'italic';
}

export const FONTS: Readonly<Record<FontKey, FontSource>> = Object.freeze({
  // Barlow Condensed (SIL Open Font License 1.1); the license is published at
  // `fonts/barlow-condensed/OFL.txt` beside the game.
  'font.display': Object.freeze({
    kind: 'font',
    url: displayFontUrl,
    family: 'Barlow Condensed',
    weight: 800,
    style: 'italic',
  }),
  'font.text': Object.freeze({
    kind: 'font',
    url: textFontUrl,
    family: 'Barlow Condensed',
    weight: 600,
    style: 'normal',
  }),
});
