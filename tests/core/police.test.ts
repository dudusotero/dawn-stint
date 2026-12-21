import { describe, expect, it } from 'vitest';
import { ASSETS } from '../../src/assets/manifest';
import { TICKS_PER_SECOND } from '../../src/core/car';
import { DAY_TICKS } from '../../src/core/day-clock';
import { PACE_SPEED } from '../../src/core/difficulty';
import {
  CAR_MODEL_COUNT,
  POLICE_CAR_INDEX,
  TRAP_ID,
  isPolice,
  speedShown,
} from '../../src/core/police';
import { trafficBetween, trafficPlan, type Vehicle } from '../../src/core/traffic';
import { modelIndex } from '../../src/render/vehicle-fit';

/** The model the drawing gives `vehicle` (`vehicles.ts`: the kind's list, picked by `modelIndex`). */
function drawnModel(vehicle: Vehicle): string {
  const source = ASSETS[`vehicle.${vehicle.kind}`];
  if (source.kind !== 'gltf-set') throw new Error('vehicle models must be a gltf-set');
  const url = source.urls[modelIndex(vehicle.id, source.urls.length)] ?? '';
  return url.slice(url.lastIndexOf('/') + 1, -'.glb'.length);
}

describe('the police car in the rules (spec 026 FR-001)', () => {
  it('names CAR_MODEL_COUNT car models with police at POLICE_CAR_INDEX', () => {
    const source = ASSETS['vehicle.car'];
    if (source.kind !== 'gltf-set') throw new Error('vehicle.car must be a gltf-set');
    expect(source.urls).toHaveLength(CAR_MODEL_COUNT);
    expect(source.urls[POLICE_CAR_INDEX]).toMatch(/\/police\.glb$/);
  });

  it('draws the police model exactly for the vehicles the rules mark, seeds 1 to 20 over days 1 to 5 (SC-001)', () => {
    let police = 0;
    let vehicles = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const plan = trafficPlan(seed);
      for (let tick = 0; tick < 5 * DAY_TICKS; tick += 1200) {
        const pace = (PACE_SPEED * tick) / TICKS_PER_SECOND;
        for (const vehicle of trafficBetween(plan, tick, pace - 300, pace + 600)) {
          vehicles++;
          const drawnPolice = drawnModel(vehicle) === 'police';
          expect(isPolice(vehicle), `seed ${seed} id ${vehicle.id}`).toBe(drawnPolice);
          if (drawnPolice) police++;
        }
      }
    }
    expect(vehicles).toBeGreaterThan(10000);
    // A sixth of the cars, about a tenth of every vehicle (spec 026 Context).
    expect(police / vehicles).toBeGreaterThan(0.06);
    expect(police / vehicles).toBeLessThan(0.16);
  }, 60_000);

  it('never marks a van or a truck, and always a trap car', () => {
    for (let id = 0; id < 600; id++) {
      expect(isPolice({ id, kind: 'van' })).toBe(false);
      expect(isPolice({ id, kind: 'truck' })).toBe(false);
    }
    expect(isPolice({ id: TRAP_ID + 2, kind: 'car' })).toBe(true);
  });

  it('reads the speed as the speedometer shows it', () => {
    expect(speedShown(24)).toBe(120);
    expect(speedShown(24.09)).toBe(120);
    expect(speedShown(24.1)).toBe(121);
    expect(speedShown(40)).toBe(200);
  });
});
