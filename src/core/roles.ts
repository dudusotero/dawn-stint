/**
 * The roles of the traffic's vehicles (spec 027 FR-003): an ambulance, a fire truck or a police car,
 * told from a vehicle's id and kind alone with the hash the drawing uses to pick its model among its
 * kind's (`render/vehicle-fit.ts`'s `modelIndex` is `carModelIndex`), so the rules and the drawing
 * agree on every id. The counts and places are the manifest's lists (tested). Nothing about the
 * traffic changes.
 */
import { carModelIndex, isPolice } from './police';
import type { Vehicle } from './traffic';

/** The van models of the traffic (the manifest's `vehicle.van` list, tested). */
export const VAN_MODEL_COUNT = 3;
/** The place of `ambulance` in that list (tested). */
export const AMBULANCE_VAN_INDEX = 1;
/** The truck models of the traffic (the manifest's `vehicle.truck` list, tested). */
export const TRUCK_MODEL_COUNT = 4;
/** The place of `firetruck` in that list (tested). */
export const FIRE_TRUCK_INDEX = 2;

export type VehicleRole = 'ambulance' | 'fireTruck' | 'police';

/** Every role, in the order the debug view lists them. */
export const ROLES: readonly VehicleRole[] = ['ambulance', 'fireTruck', 'police'];

/** The role the rules give `vehicle`, or null for none. */
export function vehicleRole(vehicle: Pick<Vehicle, 'id' | 'kind'>): VehicleRole | null {
  if (isPolice(vehicle)) return 'police';
  if (vehicle.kind === 'van' && carModelIndex(vehicle.id, VAN_MODEL_COUNT) === AMBULANCE_VAN_INDEX)
    return 'ambulance';
  if (vehicle.kind === 'truck' && carModelIndex(vehicle.id, TRUCK_MODEL_COUNT) === FIRE_TRUCK_INDEX)
    return 'fireTruck';
  return null;
}
