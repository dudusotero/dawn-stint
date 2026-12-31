/**
 * The stretch of road around the car whose vehicles are drawn, in metres of road distance relative
 * to the car (centres). Every drawn vehicle's whole length lies inside the road's drawn samples
 * (`road-window.ts`; tested), and the near end lies below the bottom of the screen at every Web QA
 * size (`view().trafficNearY`), so vehicles come up from behind the horizon and leave by the bottom.
 */
export const TRAFFIC_DRAW_WINDOW = Object.freeze({ behind: 26, ahead: 116 });

/**
 * The metres behind and ahead of the car within which the rules' places are read, so that a vehicle
 * the arrest scene moved `along` metres off its rule place (spec 054) is found for as long as its
 * drawn place is inside the window: a car pushed on at speed ends tens of metres past its rule
 * place. With nothing moved it is the window itself.
 */
export function readWindow(moved: readonly { readonly along: number }[]): {
  readonly behind: number;
  readonly ahead: number;
} {
  let behind: number = TRAFFIC_DRAW_WINDOW.behind;
  let ahead: number = TRAFFIC_DRAW_WINDOW.ahead;
  for (const { along } of moved) {
    behind = Math.max(behind, TRAFFIC_DRAW_WINDOW.behind + along);
    ahead = Math.max(ahead, TRAFFIC_DRAW_WINDOW.ahead - along);
  }
  return { behind, ahead };
}

/** Whether a vehicle whose centre is drawn this many metres ahead of the car's is in the window. */
export function inDrawWindow(ahead: number): boolean {
  return ahead >= -TRAFFIC_DRAW_WINDOW.behind && ahead <= TRAFFIC_DRAW_WINDOW.ahead;
}

/**
 * Clones per traffic model: at most 3 vehicles fit in an outer lane of the window (142 / 70 + 1) and
 * 5 in the middle lane, whose second family runs half a slot apart from day 2 on (spec 011).
 */
export const VEHICLE_POOL_PER_MODEL = 11;
