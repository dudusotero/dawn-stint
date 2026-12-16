import { describe, expect, it } from 'vitest';
import { ASSETS, type VisualKey } from '../../src/assets/manifest';
import { ROAD_LAYOUT, startCarPlace } from '../../src/core/road';

// Vite lists the files that exist, with their exact names and case.
const CAR_KIT_FILES = Object.keys(import.meta.glob('/public/models/kenney-car-kit/*.glb'));

/** Width of the Kenney Car Kit `sedan-sports` model before scaling, in metres. */
const SEDAN_SPORTS_WIDTH = 1.3;

describe('asset manifest', () => {
  it('has a source for every key', () => {
    const keys: VisualKey[] = ['car.player', 'scenery.tree', 'scenery.rock', 'road.barrier'];
    expect(Object.keys(ASSETS).sort()).toEqual([...keys].sort());
    for (const key of keys) expect(ASSETS[key]).toBeDefined();
  });

  it('points the player car to sedan-sports.glb in the car kit folder', () => {
    const car = ASSETS['car.player'];
    expect(car.kind).toBe('gltf');
    if (car.kind !== 'gltf') return;
    expect(car.url).toBe('models/kenney-car-kit/sedan-sports.glb');
    expect(CAR_KIT_FILES).toContain(`/public/${car.url}`);
  });

  it('scales the car to the core car width', () => {
    const car = ASSETS['car.player'];
    if (car.kind !== 'gltf') throw new Error('car.player must be a gltf model');
    expect(SEDAN_SPORTS_WIDTH * car.scale).toBeCloseTo(startCarPlace(ROAD_LAYOUT).width, 10);
    expect(startCarPlace(ROAD_LAYOUT).width).toBe(1.95);
  });
});
