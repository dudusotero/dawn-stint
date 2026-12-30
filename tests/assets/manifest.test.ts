import { describe, expect, it } from 'vitest';
import { swatch } from '../../src/assets/palette';
import { ENGINE_A, ENGINE_B, ENGINE_C, characterOf } from '../../src/audio/engine-drive';
import { ASSETS, ENGINES, FONTS, SOUNDS, type VisualKey } from '../../src/assets/manifest';
import { ROAD_LAYOUT, startCarPlace } from '../../src/core/road';

// Vite lists the files that exist, with their exact names and case.
const CAR_KIT_FILES = Object.keys(import.meta.glob('/public/models/kenney-car-kit/*.glb'));
const LANDSCAPE_FILES = Object.keys(
  import.meta.glob('/public/models/kenney-{nature-kit,city-kit-roads,city-kit-suburban}/*.glb'),
);

/** Width of the Kenney Car Kit `sedan-sports` model before scaling, in metres. */
const SEDAN_SPORTS_WIDTH = 1.3;

describe('asset manifest', () => {
  it('has a source for every key', () => {
    const keys: VisualKey[] = [
      'car.earlyRiser',
      'car.heavyweight',
      'car.violetHour',
      'vehicle.car',
      'vehicle.van',
      'vehicle.truck',
      'scenery.tree',
      'scenery.rock',
      'scenery.sign',
      'scenery.pole',
      'scenery.fence',
      'scenery.building',
      'road.barrier',
      'place.coast.palm',
      'place.coast.umbrella',
      'place.coast.kiosk',
      'place.coast.boat',
      'place.coast.beachHouse',
      'place.coast.ropeFence',
      'place.coast.duneBush',
      'place.desert.saguaro',
      'place.desert.barrelCactus',
      'place.desert.dryBush',
      'place.desert.windPump',
      'place.desert.redRock',
      'place.desert.rockTower',
      'place.desert.adobe',
      'place.desert.wireFence',
      'place.city.shop',
      'place.city.flats',
      'place.city.office',
      'place.city.square',
      'place.city.cityTree',
      'place.city.streetLamp',
      'place.city.busStop',
      'place.city.bench',
      'place.city.hedge',
    ];
    expect(Object.keys(ASSETS).sort()).toEqual([...keys].sort());
    for (const key of keys) expect(ASSETS[key]).toBeDefined();
  });

  it('points the first car to sedan-sports.glb in the car kit folder', () => {
    const car = ASSETS['car.earlyRiser'];
    expect(car.kind).toBe('gltf');
    if (car.kind !== 'gltf') return;
    expect(car.url).toBe('models/kenney-car-kit/sedan-sports.glb');
    expect(CAR_KIT_FILES).toContain(`/public/${car.url}`);
  });

  it('points the other cars to the pickup in rose and the game’s own sports car (spec 022)', () => {
    const own = Object.keys(import.meta.glob('/public/models/dawn-stint/*.glb'));
    expect(ASSETS['car.heavyweight']).toMatchObject({
      url: 'models/kenney-car-kit/truck.glb',
      scale: 1.3,
      repaint: { color: swatch('rose') },
    });
    expect(CAR_KIT_FILES).toContain('/public/models/kenney-car-kit/truck.glb');
    expect(ASSETS['car.violetHour']).toMatchObject({
      url: 'models/dawn-stint/sports-car.glb',
      scale: 1.5,
    });
    expect(own).toContain('/public/models/dawn-stint/sports-car.glb');
    for (const key of ['car.earlyRiser', 'car.violetHour'] as const)
      expect(ASSETS[key]).not.toHaveProperty('repaint');
  });

  it('names an engine of its own for each car (spec 022 FR-006)', () => {
    expect(Object.keys(ENGINES)).toEqual(['engine.four', 'engine.eight', 'engine.six']);
    expect(characterOf('engine.four')).toBe(ENGINE_A);
    expect(characterOf('engine.eight')).toBe(ENGINE_B);
    expect(characterOf('engine.six')).toBe(ENGINE_C);
  });

  it('points every traffic model to a file of the car kit, case kept', () => {
    const expected = {
      'vehicle.car': ['sedan', 'hatchback-sports', 'taxi', 'suv', 'police', 'suv-luxury'],
      'vehicle.van': ['van', 'ambulance', 'truck-flat'],
      'vehicle.truck': ['delivery', 'delivery-flat', 'firetruck', 'garbage-truck'],
    } as const;
    for (const [key, names] of Object.entries(expected)) {
      const source = ASSETS[key as VisualKey];
      if (source.kind !== 'gltf-set') throw new Error(`${key} must be a gltf-set`);
      expect(source.urls).toEqual(names.map((n) => `models/kenney-car-kit/${n}.glb`));
      for (const url of source.urls) expect(CAR_KIT_FILES).toContain(`/public/${url}`);
    }
  });

  it('points every landscape kind to files of the Kenney kits the owner named (spec 010)', () => {
    for (const kind of ['tree', 'rock', 'sign', 'pole', 'fence', 'building'] as const) {
      const source = ASSETS[`scenery.${kind}`];
      if (source.kind !== 'gltf-set') throw new Error(`scenery.${kind} must be a gltf-set`);
      expect(source.urls.length).toBeGreaterThan(0);
      for (const url of source.urls) expect(LANDSCAPE_FILES).toContain(`/public/${url}`);
    }
  });

  it('scales the first car to the core car width', () => {
    const car = ASSETS['car.earlyRiser'];
    if (car.kind !== 'gltf') throw new Error('car.earlyRiser must be a gltf model');
    expect(SEDAN_SPORTS_WIDTH * car.scale).toBeCloseTo(startCarPlace(ROAD_LAYOUT).width, 10);
    expect(startCarPlace(ROAD_LAYOUT).width).toBe(1.95);
  });

  it('loops the title theme between 7.555 s and 60.4526 s', () => {
    const theme = SOUNDS['sound.theme'];
    expect(theme.url).toEqual(expect.stringContaining('title-theme'));
    expect(theme.loopStart).toBe(7.555);
    expect(theme.loopEnd).toBe(60.4526);
  });

  it('keeps the highlight and press cues without a file', () => {
    expect(SOUNDS['sound.highlight'].url).toBeNull();
    expect(SOUNDS['sound.press'].url).toBeNull();
  });

  it('points the fonts to the two Barlow Condensed files', () => {
    expect(FONTS['font.display']).toMatchObject({ weight: 800, style: 'italic' });
    expect(FONTS['font.display'].url).toContain('barlow-condensed-800-italic');
    expect(FONTS['font.text']).toMatchObject({ weight: 600, style: 'normal' });
    expect(FONTS['font.text'].url).toContain('barlow-condensed-600');
  });
});
