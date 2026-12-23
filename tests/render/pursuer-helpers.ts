import { TRAP_ID, isTrapId, trapOf, trapVehicle } from '../../src/core/police';
import type { RaceState } from '../../src/core/race';
import { trafficBetween, type Vehicle } from '../../src/core/traffic';

/** The hit vehicle as the traffic (or the trap) gave it on the hit tick. */
export function hitVehicle(race: RaceState, id: number): Vehicle {
  if (isTrapId(id)) return trapVehicle(trapOf(race.seed, id - TRAP_ID)!);
  const d = race.car.distance;
  const found = trafficBetween(race.traffic!, race.tick, d - 40, d + 40).find((v) => v.id === id);
  if (!found) throw new Error(`no vehicle ${id}`);
  return found;
}

