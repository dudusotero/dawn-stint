/**
 * The places' models by kind (spec 042 FR-003): each kind reaches its builder through its asset
 * manifest key of the code kind, so a model can be replaced without changing game code.
 */
import type { BufferGeometry } from 'three';
import { ASSETS, type PlaceBuilder, type PlaceVisualKey } from '../../assets/manifest';
import type { PlaceKind } from '../../core/place-scenery';
import { CITY_BUILDERS } from './city';
import { COAST_BUILDERS } from './coast';
import { DESERT_BUILDERS } from './desert';

export const PLACE_KEYS: Readonly<Record<PlaceKind, PlaceVisualKey>> = Object.freeze({
  palm: 'place.coast.palm',
  umbrella: 'place.coast.umbrella',
  kiosk: 'place.coast.kiosk',
  boat: 'place.coast.boat',
  beachHouse: 'place.coast.beachHouse',
  ropeFence: 'place.coast.ropeFence',
  duneBush: 'place.coast.duneBush',
  saguaro: 'place.desert.saguaro',
  barrelCactus: 'place.desert.barrelCactus',
  dryBush: 'place.desert.dryBush',
  windPump: 'place.desert.windPump',
  redRock: 'place.desert.redRock',
  rockTower: 'place.desert.rockTower',
  adobe: 'place.desert.adobe',
  wireFence: 'place.desert.wireFence',
  shop: 'place.city.shop',
  flats: 'place.city.flats',
  office: 'place.city.office',
  square: 'place.city.square',
  cityTree: 'place.city.cityTree',
  streetLamp: 'place.city.streetLamp',
  busStop: 'place.city.busStop',
  bench: 'place.city.bench',
  hedge: 'place.city.hedge',
});

const BUILDERS: Readonly<Record<PlaceBuilder, () => BufferGeometry[]>> = {
  ...COAST_BUILDERS,
  ...DESERT_BUILDERS,
  ...CITY_BUILDERS,
};

/** The variants of a place kind's model, built from its manifest key. */
export function buildPlaceModel(kind: PlaceKind): BufferGeometry[] {
  const key = PLACE_KEYS[kind];
  const source = ASSETS[key];
  if (source.kind !== 'code' || source.builder === 'barrier') {
    throw new Error(`Asset ${key} is not a code-built place model`);
  }
  return BUILDERS[source.builder]();
}
