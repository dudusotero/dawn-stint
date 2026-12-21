/** Helpers of spec 025's tests: the visits counted by SC-002 and a visit's vehicle at a tick. */
import { DAY_TICKS } from '../../src/core/day-clock';
import { PACE_SPEED } from '../../src/core/difficulty';
import { PHASE_AT } from '../../src/core/lane-change';
import {
  CHANGE_WINDOW_TICKS,
  changesInWindow,
  extraVehicleAt,
  vehicleAt,
  type PlannedChange,
  type TrafficPlan,
  type Vehicle,
} from '../../src/core/traffic';

export const DAYS = 6;
export const WINDOWS_PER_DAY = DAY_TICKS / CHANGE_WINDOW_TICKS;
export const NONE = { steer: 0, brake: false };

/** The vehicle of a planned change's slot at a tick. */
export function vehicleOf(plan: TrafficPlan, change: PlannedChange, tick: number): Vehicle {
  const v =
    change.family === 3
      ? extraVehicleAt(plan, change.slot, tick)
      : vehicleAt(plan, change.family as 0 | 1 | 2, change.slot, tick);
  if (v === null) throw new Error('empty slot');
  return v;
}

/** The visits whose move starts within 400 m ahead of or behind the top-speed point, by day. */
export function countedChanges(plan: TrafficPlan): PlannedChange[][] {
  const days: PlannedChange[][] = Array.from({ length: DAYS }, () => []);
  for (let w = 0; w < DAYS * WINDOWS_PER_DAY; w++) {
    const pace = (PACE_SPEED * w * CHANGE_WINDOW_TICKS) / 60;
    // A vehicle met within 400 m during the window was this far from the pace at its start.
    for (const c of changesInWindow(plan, w, pace - 420, pace + 1020)) {
      const move = c.start + PHASE_AT.move;
      const v = vehicleOf(plan, c, move);
      if (Math.abs(v.place - (PACE_SPEED * move) / 60) <= 400) {
        days[Math.floor(w / WINDOWS_PER_DAY)]!.push(c);
      }
    }
  }
  return days;
}
