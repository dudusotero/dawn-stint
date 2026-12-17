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
  | 'scenery.sign'
  | 'scenery.pole'
  | 'scenery.fence'
  | 'scenery.building'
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
      /**
       * The models' axis that runs along the road, for landscape sets: 'z' (the way a model faces)
       * or 'x' (fences, signs and houses, which stand side-on to the road). Vehicles use 'z'.
       */
      readonly alongAxis?: 'x' | 'z';
    }
  | { readonly kind: 'code'; readonly builder: 'barrier' };

const CAR_KIT = 'models/kenney-car-kit/';
const NATURE_KIT = 'models/kenney-nature-kit/';
const ROADS_KIT = 'models/kenney-city-kit-roads/';
const SUBURBAN_KIT = 'models/kenney-city-kit-suburban/';

/** A landscape set (spec 010 FR-006): models from the Kenney kits the owner named (CC0). */
function landscapeSet(alongAxis: 'x' | 'z', ...paths: string[]): AssetSource {
  return Object.freeze({ kind: 'gltf-set', urls: Object.freeze(paths), alongAxis });
}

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
  // The landscape (spec 010): Kenney Nature Kit 2.1, City Kit (Roads) 2.2 and City Kit (Suburban)
  // 2.0, all CC0; each model is fitted to its object's footprint and height in the rules.
  'scenery.tree': landscapeSet(
    'z',
    `${NATURE_KIT}tree_default.glb`,
    `${NATURE_KIT}tree_oak.glb`,
    `${NATURE_KIT}tree_cone.glb`,
  ),
  'scenery.rock': landscapeSet('z', `${NATURE_KIT}rock_largeB.glb`, `${NATURE_KIT}rock_tallA.glb`),
  'scenery.sign': landscapeSet('x', `${NATURE_KIT}sign.glb`, `${ROADS_KIT}road-sign-empty.glb`),
  'scenery.pole': landscapeSet('z', `${ROADS_KIT}electricity-pole-single.glb`),
  'scenery.fence': landscapeSet('x', `${NATURE_KIT}fence_simple.glb`),
  'scenery.building': landscapeSet(
    'x',
    `${SUBURBAN_KIT}building-type-a.glb`,
    `${SUBURBAN_KIT}building-type-h.glb`,
    `${SUBURBAN_KIT}building-type-i.glb`,
  ),
  'road.barrier': Object.freeze({ kind: 'code', builder: 'barrier' }),
});

/** The race's sounds (spec 012 FR-007). */
export type RaceSoundKey =
  | 'sound.engine'
  | 'sound.wind'
  | 'sound.tyres.asphalt'
  | 'sound.tyres.shoulder'
  | 'sound.tyres.snow'
  | 'sound.barrier'
  | 'sound.crash'
  | 'sound.target'
  | 'sound.dayTurn'
  | 'sound.ambience.sunrise'
  | 'sound.ambience.daylight'
  | 'sound.ambience.dusk'
  | 'sound.ambience.night';

/** Every race sound key, in a fixed order. */
export const RACE_SOUND_KEYS: readonly RaceSoundKey[] = Object.freeze([
  'sound.engine',
  'sound.wind',
  'sound.tyres.asphalt',
  'sound.tyres.shoulder',
  'sound.tyres.snow',
  'sound.barrier',
  'sound.crash',
  'sound.target',
  'sound.dayTurn',
  'sound.ambience.sunrise',
  'sound.ambience.daylight',
  'sound.ambience.dusk',
  'sound.ambience.night',
]);

/** Every sound reaches the game through one of these keys (constitution II). */
export type SoundKey = 'sound.theme' | 'sound.highlight' | 'sound.press' | RaceSoundKey;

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
  // The race's sounds (spec 012): the owner decided they are generated in code with Web Audio
  // (issue #11), so no key has a file; a file set here later replaces the generated sound.
  ...Object.fromEntries(
    RACE_SOUND_KEYS.map((key) => [key, Object.freeze({ kind: 'audio', url: null })]),
  ),
} as Record<SoundKey, SoundSource>);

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
