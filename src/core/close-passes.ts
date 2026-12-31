/**
 * Close passes (spec 039): an overtake (spec 005) whose side-by-side stretch kept the car's side
 * within `CLOSE_GAP` of the vehicle's, with no touch of that vehicle, lights one of the nitro's
 * marks; the `CLOSE_PER_NITRO`th adds a nitro (FR-001, FR-002). The open stretches, the marks and the
 * last close pass are plain data in `RaceState.close`. Pure functions and plain data only.
 */
import { NO_CHAIN, type ChainNow, type EndedChain } from './close-chain';
import { footprintsOverlap } from './contact';
import { NITRO_MAX, type NitroState } from './nitro';
import { relationOf, type Side } from './overtakes';
import { ROAD_LAYOUT, startCarPlace } from './road';
import { vehicleOffset, type Vehicle } from './traffic';

/** The largest gap across, metres, between the two sides for a close pass (the owner's 0.5 m). */
export const CLOSE_GAP = 0.5;
/** Close passes per nitro: the fifth adds one and darkens the marks. */
export const CLOSE_PER_NITRO = 5;

const CAR_WIDTH = startCarPlace(ROAD_LAYOUT).width;

/** A vehicle side by side with the car after it was last wholly ahead. */
export interface CloseStretch {
  readonly id: number;
  /** The smallest gap across so far, metres; negative while the footprints overlap across. */
  readonly gap: number;
  /** The stepped car overlapped this vehicle on a tick of the stretch. */
  readonly touched: boolean;
}

export type CloseSide = 'left' | 'right';

export interface ClosePass {
  readonly tick: number;
  readonly vehicleId: number;
  /** The vehicle's side of the car. */
  readonly side: CloseSide;
  /** The mark it lit, 1 to `CLOSE_PER_NITRO` (the last adds a nitro); 0 with the tanks full. */
  readonly lit: number;
}

export interface CloseState {
  /** Marks lit, 0 to `CLOSE_PER_NITRO − 1`. */
  readonly marks: number;
  /** The open stretches, sorted by id. */
  readonly open: readonly CloseStretch[];
  readonly last: ClosePass | null;
  /** Close passes in the race. */
  readonly passes: number;
  /** Nitros they added. */
  readonly nitros: number;
  /** The chain running now (spec 052). */
  readonly chain: ChainNow;
  /** The last chain that ended in this race (spec 052). */
  readonly ended: EndedChain | null;
}

/** A close pass found on a tick, before it is charged. */
export interface FoundPass {
  readonly vehicleId: number;
  readonly side: CloseSide;
}

export function createClose(marks = 0): CloseState {
  const m = Math.min(CLOSE_PER_NITRO - 1, Math.max(0, Math.floor(marks)));
  return { marks: m, open: [], last: null, passes: 0, nitros: 0, chain: NO_CHAIN, ended: null };
}

/** Metres across between the car's side and the vehicle's facing side; negative when overlapping. */
export function gapAcross(car: { readonly offset: number }, vehicle: Vehicle): number {
  return Math.abs(car.offset - vehicleOffset(vehicle)) - (CAR_WIDTH + vehicle.width) / 2;
}

/** Offsets grow to the left (`laneCentre`), so a vehicle at a smaller offset is on the right. */
function sideOf(car: { readonly offset: number }, vehicle: Vehicle): CloseSide {
  return vehicleOffset(vehicle) < car.offset ? 'right' : 'left';
}

/**
 * The stretches after a tick and the close passes it made (FR-001), in id order. `sidesBefore` are
 * spec 005's last wholly sides before the tick, `near` the count's vehicles now (the police out of
 * the race already dropped), `stepped` the car before the contact's push and `car` after it.
 */
export function closeStep(
  open: readonly CloseStretch[],
  sidesBefore: readonly (readonly [number, Side])[],
  near: readonly Vehicle[],
  stepped: { readonly distance: number; readonly offset: number },
  car: { readonly distance: number; readonly offset: number },
): { readonly open: CloseStretch[]; readonly found: FoundPass[] } {
  const known = new Map(sidesBefore);
  const stretches = new Map(open.map((s) => [s.id, s]));
  const next: CloseStretch[] = [];
  const found: FoundPass[] = [];
  const sorted = [...near].sort((a, b) => a.id - b.id);
  for (const vehicle of sorted) {
    if (known.get(vehicle.id) !== 'ahead') continue;
    const relation = relationOf(vehicle, car);
    const before = stretches.get(vehicle.id);
    const touched = footprintsOverlap(stepped, vehicle);
    if (relation === 'alongside') {
      const gap = gapAcross(car, vehicle);
      next.push({
        id: vehicle.id,
        gap: before === undefined ? gap : Math.min(before.gap, gap),
        touched: (before?.touched ?? false) || touched,
      });
    } else if (relation === 'behind') {
      if (before !== undefined && !before.touched && !touched && before.gap <= CLOSE_GAP) {
        found.push({ vehicleId: vehicle.id, side: sideOf(car, vehicle) });
      }
    }
  }
  return { open: next, found };
}

/**
 * The marks and the nitro after the tick's close passes, taken in turn (FR-002): each lights a mark
 * while fewer than `NITRO_MAX` are kept, the `CLOSE_PER_NITRO`th adds a nitro and darkens the marks.
 */
export function chargeClose(
  close: CloseState,
  nitro: NitroState,
  found: readonly FoundPass[],
  tick: number,
): { readonly close: CloseState; readonly nitro: NitroState } {
  let { marks, last, passes, nitros } = close;
  let kept = nitro;
  for (const pass of found) {
    let lit = 0;
    if (kept.count < NITRO_MAX) {
      lit = marks + 1;
      if (lit >= CLOSE_PER_NITRO) {
        marks = 0;
        nitros += 1;
        kept = { ...kept, count: kept.count + 1 };
      } else {
        marks = lit;
      }
    }
    passes += 1;
    last = { tick, vehicleId: pass.vehicleId, side: pass.side, lit };
  }
  return { close: { ...close, marks, last, passes, nitros }, nitro: kept };
}
