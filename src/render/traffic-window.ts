/**
 * The stretch of road around the car whose vehicles are drawn, in metres of road distance relative
 * to the car (centres). Every drawn vehicle's whole length lies inside the road's drawn samples
 * (`road-window.ts`; tested), and the near end lies below the bottom of the screen at every Web QA
 * size (`view().trafficNearY`), so vehicles come up from behind the horizon and leave by the bottom.
 */
export const TRAFFIC_DRAW_WINDOW = Object.freeze({ behind: 26, ahead: 116 });

/** Clones per traffic model: at most 3 vehicles per lane fit in the window (142 / 64 + 1). */
export const VEHICLE_POOL_PER_MODEL = 9;
