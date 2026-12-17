/**
 * The count of overtakes, from the positions only: a vehicle last wholly ahead of the car and next
 * found wholly behind it counts +1; the other way round −1, never below 0; alongside changes
 * nothing. Only the vehicles within `COUNT_WINDOW` of the car are tracked: outside it a vehicle is
 * wholly on one side and can change side only by passing the car, inside the window.
 */
import { ROAD_LAYOUT, startCarPlace } from './road';
import type { Vehicle } from './traffic';

export const COUNT_WINDOW = 200;

const HALF_CAR = startCarPlace(ROAD_LAYOUT).length / 2;

export type Side = 'ahead' | 'behind';
export type Relation = Side | 'alongside';

export interface OvertakeState {
  readonly count: number;
  readonly passes: number;
  readonly passedBy: number;
  /** The last side each tracked vehicle was wholly on, sorted by id. */
  readonly sides: readonly (readonly [number, Side])[];
}

/** Where the vehicle is along the road from the car. */
export function relationOf(vehicle: Vehicle, car: { readonly distance: number }): Relation {
  if (vehicle.place - vehicle.length / 2 >= car.distance + HALF_CAR) return 'ahead';
  if (vehicle.place + vehicle.length / 2 <= car.distance - HALF_CAR) return 'behind';
  return 'alongside';
}

function sidesOf(
  vehicles: readonly Vehicle[],
  car: { readonly distance: number },
  known: ReadonlyMap<number, Side>,
): (readonly [number, Side])[] {
  const sides: (readonly [number, Side])[] = [];
  for (const vehicle of vehicles) {
    const relation = relationOf(vehicle, car);
    const side = relation === 'alongside' ? known.get(vehicle.id) : relation;
    if (side !== undefined) sides.push([vehicle.id, side]);
  }
  return sides.sort((a, b) => a[0] - b[0]);
}

export function createOvertakes(
  vehicles: readonly Vehicle[],
  car: { readonly distance: number },
): OvertakeState {
  return { count: 0, passes: 0, passedBy: 0, sides: sidesOf(vehicles, car, new Map()) };
}

/** The count after a tick; `vehicles` are those within `COUNT_WINDOW` of the car now. */
export function updateOvertakes(
  state: OvertakeState,
  vehicles: readonly Vehicle[],
  car: { readonly distance: number },
): OvertakeState {
  const known = new Map(state.sides);
  let { count, passes, passedBy } = state;
  for (const vehicle of vehicles) {
    const before = known.get(vehicle.id);
    const now = relationOf(vehicle, car);
    if (before === 'ahead' && now === 'behind') {
      count += 1;
      passes += 1;
    } else if (before === 'behind' && now === 'ahead') {
      count = Math.max(0, count - 1);
      passedBy += 1;
    }
  }
  return { count, passes, passedBy, sides: sidesOf(vehicles, car, known) };
}
