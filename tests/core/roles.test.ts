/** Spec 027 SC-002: the rules' role of a vehicle is the model the drawing picks for it. */
import { describe, expect, it } from 'vitest';
import { ASSETS } from '../../src/assets/manifest';
import {
  AMBULANCE_VAN_INDEX,
  FIRE_TRUCK_INDEX,
  TRUCK_MODEL_COUNT,
  VAN_MODEL_COUNT,
  vehicleRole,
} from '../../src/core/roles';
import type { VehicleKind } from '../../src/core/traffic';
import { modelIndex } from '../../src/render/vehicle-fit';

function models(kind: VehicleKind): string[] {
  const source = ASSETS[`vehicle.${kind}`];
  if (source.kind !== 'gltf-set') throw new Error('vehicle models must be a gltf-set');
  return source.urls.map((url) => url.slice(url.lastIndexOf('/') + 1, -'.glb'.length));
}

const ROLE_OF_MODEL: Record<string, string> = {
  ambulance: 'ambulance',
  firetruck: 'fireTruck',
  police: 'police',
};

describe('the vehicles roles (FR-003)', () => {
  it('names the manifest lists with the ambulance and the fire truck at their places', () => {
    expect(models('van')).toHaveLength(VAN_MODEL_COUNT);
    expect(models('van')[AMBULANCE_VAN_INDEX]).toBe('ambulance');
    expect(models('truck')).toHaveLength(TRUCK_MODEL_COUNT);
    expect(models('truck')[FIRE_TRUCK_INDEX]).toBe('firetruck');
  });

  it('agrees with the drawn model on every id of both ranges and every kind (SC-002)', () => {
    const kinds: VehicleKind[] = ['car', 'van', 'truck'];
    const lists = Object.fromEntries(kinds.map((kind) => [kind, models(kind)]));
    const counts: Record<string, number> = {};
    const ranges: [number, number][] = [
      [-1000, 100_000],
      [2 ** 24, 2 ** 24 + 100_000],
    ];
    for (const [from, to] of ranges)
      for (let id = from; id <= to; id++)
        for (const kind of kinds) {
          const list = lists[kind]!;
          const drawn = list[modelIndex(id, list.length)]!;
          const role = vehicleRole({ id, kind });
          if (role !== (ROLE_OF_MODEL[drawn] ?? null))
            throw new Error(`id ${id} ${kind}: role ${role}, drawn ${drawn}`);
          if (role) counts[`${kind} ${role}`] = (counts[`${kind} ${role}`] ?? 0) + 1;
        }
    // No car is an ambulance or fire truck, no van or truck a police car.
    expect(Object.keys(counts).sort()).toEqual(['car police', 'truck fireTruck', 'van ambulance']);
  });
});
