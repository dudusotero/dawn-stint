/**
 * Asset manifest: every visual, sound and typeface reaches the game through one of these keys, so a
 * finished model or sound can replace a placeholder later without touching game code (constitution II).
 */

// Vite's `?url` imports give the built file's hashed address without fetching anything at import:
// the theme is fetched only after the first press, the fonts when `src/ui/fonts.ts` registers them.
import titleThemeUrl from './audio/title-theme.mp3?url';
import displayFontUrl from './fonts/barlow-condensed/barlow-condensed-800-italic.woff2?url';
import textFontUrl from './fonts/barlow-condensed/barlow-condensed-600.woff2?url';
import { swatch } from './palette';

/** The player's cars (spec 022), which `cars.ts` names. */
export type CarVisualKey = 'car.earlyRiser' | 'car.heavyweight' | 'car.violetHour';

export type VisualKey =
  | CarVisualKey
  | 'vehicle.car'
  | 'vehicle.van'
  | 'vehicle.truck'
  | 'scenery.tree'
  | 'scenery.rock'
  | 'scenery.sign'
  | 'scenery.pole'
  | 'scenery.fence'
  | 'scenery.building'
  | 'road.barrier'
  | PlaceVisualKey;

/** The places' models (spec 042 FR-003): built in code, one key per kind of object. */
export type PlaceVisualKey =
  | 'place.coast.palm'
  | 'place.coast.umbrella'
  | 'place.coast.kiosk'
  | 'place.coast.boat'
  | 'place.coast.beachHouse'
  | 'place.coast.ropeFence'
  | 'place.coast.duneBush'
  | 'place.desert.saguaro'
  | 'place.desert.barrelCactus'
  | 'place.desert.dryBush'
  | 'place.desert.windPump'
  | 'place.desert.redRock'
  | 'place.desert.rockTower'
  | 'place.desert.adobe'
  | 'place.desert.wireFence'
  | 'place.city.shop'
  | 'place.city.flats'
  | 'place.city.office'
  | 'place.city.square'
  | 'place.city.cityTree'
  | 'place.city.streetLamp'
  | 'place.city.busStop'
  | 'place.city.bench'
  | 'place.city.hedge';

/** The code builders of the places' models (`src/render/place-models/`). */
export type PlaceBuilder =
  | 'coast.palm'
  | 'coast.umbrella'
  | 'coast.kiosk'
  | 'coast.boat'
  | 'coast.beachHouse'
  | 'coast.ropeFence'
  | 'coast.duneBush'
  | 'desert.saguaro'
  | 'desert.barrelCactus'
  | 'desert.dryBush'
  | 'desert.windPump'
  | 'desert.redRock'
  | 'desert.rockTower'
  | 'desert.adobe'
  | 'desert.wireFence'
  | 'city.shop'
  | 'city.flats'
  | 'city.office'
  | 'city.square'
  | 'city.cityTree'
  | 'city.streetLamp'
  | 'city.busStop'
  | 'city.bench'
  | 'city.hedge';

/**
 * One paint of a Kenney vehicle drawn in another colour (spec 022 FR-005, `repaint.ts`); the kit's
 * files stay as they are. In the kit's texture each paint is a cell, a vertical gradient.
 */
export interface Repaint {
  /** The cell's column and row in the texture's grid of 16 × 4. */
  readonly cell: readonly [column: number, row: number];
  /** The kit's colours of the cell's first and last rows. */
  readonly kit: readonly [first: number, last: number];
  /** The texture's row (of 512) that most of the paint is drawn from: `color` is that row's. */
  readonly mainRow: number;
  /** `0xRRGGBB` (sRGB). */
  readonly color: number;
}

export type AssetSource =
  | {
      readonly kind: 'gltf';
      /** Relative to the public folder; the loader resolves it against `import.meta.env.BASE_URL`. */
      readonly url: string;
      /** Uniform scale applied to the model. */
      readonly scale: number;
      readonly repaint?: Repaint;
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
      /** The models drawn with one paint in another colour, by address. */
      readonly repaints?: Readonly<Record<string, Repaint>>;
    }
  | { readonly kind: 'code'; readonly builder: 'barrier' | PlaceBuilder };

const CAR_KIT = 'models/kenney-car-kit/';
const NATURE_KIT = 'models/kenney-nature-kit/';
const ROADS_KIT = 'models/kenney-city-kit-roads/';
const SUBURBAN_KIT = 'models/kenney-city-kit-suburban/';

/** A landscape set (spec 010 FR-006): models from the Kenney kits the owner named (CC0). */
function landscapeSet(alongAxis: 'x' | 'z', ...paths: string[]): AssetSource {
  return Object.freeze({ kind: 'gltf-set', urls: Object.freeze(paths), alongAxis });
}

/** A traffic set: the models of one kind, with those whose kit orange is drawn in wine red. */
function gltfSet(names: readonly string[], orange: readonly string[] = []): AssetSource {
  return Object.freeze({
    kind: 'gltf-set',
    urls: Object.freeze(names.map((name) => `${CAR_KIT}${name}.glb`)),
    ...(orange.length > 0 && {
      repaints: Object.freeze(
        Object.fromEntries(orange.map((name) => [`${CAR_KIT}${name}.glb`, WINE_RED])),
      ),
    }),
  });
}

/**
 * The kit's orange on the traffic, in wine red: today's car is the only orange vehicle on the road
 * (the owner's decision, issue #85). A colour of the models, like the kit's own, not of the palette.
 */
const WINE_RED: Repaint = Object.freeze<Repaint>({
  cell: [13, 1],
  kit: [0xff6d40, 0xcf534f],
  mainRow: 140,
  color: 0x7e1022,
});

export const ASSETS: Readonly<Record<VisualKey, AssetSource>> = Object.freeze({
  // The player's cars (spec 022), each scaled to the core car's width of 1.95 m. Kenney Car Kit
  // `sedan-sports` (CC0) is 1.3 m wide.
  'car.earlyRiser': Object.freeze({
    kind: 'gltf',
    url: `${CAR_KIT}sedan-sports.glb`,
    scale: 1.5,
  }),
  // The kit's pickup, 1.5 m wide; its green is the traffic's hatchback's, so it is drawn in rose.
  'car.heavyweight': Object.freeze({
    kind: 'gltf',
    url: `${CAR_KIT}truck.glb`,
    scale: 1.3,
    repaint: Object.freeze<Repaint>({
      cell: [7, 1],
      kit: [0x60ca8b, 0x198268],
      mainRow: 204,
      color: swatch('rose'),
    }),
  }),
  // The game's own sports car, 1.3 m wide (CREDITS.md).
  'car.violetHour': Object.freeze({
    kind: 'gltf',
    url: 'models/dawn-stint/sports-car.glb',
    scale: 1.5,
  }),
  // The traffic, from the same Kenney Car Kit (CC0); `delivery` and `delivery-flat` play the
  // truck (the kit's `truck` is a pickup). The models added by spec 024 come after the others, in
  // the issue's order; the fire truck's body and the ambulance's stripe are the kit's orange.
  'vehicle.car': gltfSet(
    ['sedan', 'hatchback-sports', 'taxi', 'suv', 'police', 'suv-luxury'],
    ['sedan'],
  ),
  'vehicle.van': gltfSet(['van', 'ambulance', 'truck-flat'], ['ambulance']),
  'vehicle.truck': gltfSet(
    ['delivery', 'delivery-flat', 'firetruck', 'garbage-truck'],
    ['delivery-flat', 'firetruck'],
  ),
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
  // The places (spec 042): the game's own models, built in code; the countryside keeps the kits'.
  'place.coast.palm': Object.freeze({ kind: 'code', builder: 'coast.palm' }),
  'place.coast.umbrella': Object.freeze({ kind: 'code', builder: 'coast.umbrella' }),
  'place.coast.kiosk': Object.freeze({ kind: 'code', builder: 'coast.kiosk' }),
  'place.coast.boat': Object.freeze({ kind: 'code', builder: 'coast.boat' }),
  'place.coast.beachHouse': Object.freeze({ kind: 'code', builder: 'coast.beachHouse' }),
  'place.coast.ropeFence': Object.freeze({ kind: 'code', builder: 'coast.ropeFence' }),
  'place.coast.duneBush': Object.freeze({ kind: 'code', builder: 'coast.duneBush' }),
  'place.desert.saguaro': Object.freeze({ kind: 'code', builder: 'desert.saguaro' }),
  'place.desert.barrelCactus': Object.freeze({ kind: 'code', builder: 'desert.barrelCactus' }),
  'place.desert.dryBush': Object.freeze({ kind: 'code', builder: 'desert.dryBush' }),
  'place.desert.windPump': Object.freeze({ kind: 'code', builder: 'desert.windPump' }),
  'place.desert.redRock': Object.freeze({ kind: 'code', builder: 'desert.redRock' }),
  'place.desert.rockTower': Object.freeze({ kind: 'code', builder: 'desert.rockTower' }),
  'place.desert.adobe': Object.freeze({ kind: 'code', builder: 'desert.adobe' }),
  'place.desert.wireFence': Object.freeze({ kind: 'code', builder: 'desert.wireFence' }),
  'place.city.shop': Object.freeze({ kind: 'code', builder: 'city.shop' }),
  'place.city.flats': Object.freeze({ kind: 'code', builder: 'city.flats' }),
  'place.city.office': Object.freeze({ kind: 'code', builder: 'city.office' }),
  'place.city.square': Object.freeze({ kind: 'code', builder: 'city.square' }),
  'place.city.cityTree': Object.freeze({ kind: 'code', builder: 'city.cityTree' }),
  'place.city.streetLamp': Object.freeze({ kind: 'code', builder: 'city.streetLamp' }),
  'place.city.busStop': Object.freeze({ kind: 'code', builder: 'city.busStop' }),
  'place.city.bench': Object.freeze({ kind: 'code', builder: 'city.bench' }),
  'place.city.hedge': Object.freeze({ kind: 'code', builder: 'city.hedge' }),
});

/** The engines of the player's cars (spec 022 FR-006), which `cars.ts` names. */
export type EngineKey = 'engine.four' | 'engine.eight' | 'engine.six';

/** An engine made by code from a block of data of `src/audio/engine-drive.ts`. */
export interface EngineSource {
  readonly kind: 'code';
  readonly character: 'A' | 'B' | 'C';
}

export const ENGINES: Readonly<Record<EngineKey, EngineSource>> = Object.freeze({
  'engine.four': Object.freeze({ kind: 'code', character: 'A' }),
  'engine.eight': Object.freeze({ kind: 'code', character: 'B' }),
  'engine.six': Object.freeze({ kind: 'code', character: 'C' }),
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
  | 'sound.ambience.night'
  | 'sound.siren'
  | 'sound.fine'
  | 'sound.canister'
  | 'sound.canisterFull'
  | 'sound.closePass';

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
  // The police (spec 026): the pursuit's siren and the speed trap's fine.
  'sound.siren',
  'sound.fine',
  // The nitro (spec 033): a canister collected.
  'sound.canister',
  // The nitro tanks (spec 035): a canister passed over while both tanks are full.
  'sound.canisterFull',
  // The close-pass chain (spec 052): a close pass's own sound, at five steps.
  'sound.closePass',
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
