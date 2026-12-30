/**
 * The nitro tanks on the scoreboard (spec 035): what they show from the race's nitro state, and the
 * full pass, a canister the car starts to touch while 2 are kept (the one just taken excepted), found
 * from two consecutive race states with the core's own canister helpers. Presentation only: it reads
 * race states and is never written back.
 */
import { CLOSE_PER_NITRO, type CloseState } from '../core/close-passes';
import {
  CANISTERS_PER_DAY,
  CANISTER_SIZE,
  NITRO_MAX,
  NITRO_SPEED,
  NITRO_TICKS,
  canisterOf,
  canistersBetween,
  nitroTicksLeft,
  touchesCanister,
  type NitroState,
} from '../core/nitro';
import { TICKS_PER_SECOND, type CarState } from '../core/car';
import { trapOf, type TrapPass } from '../core/police';

/** A full pass blinks the tanks for this many ticks (0.9 s; FR-003). */
export const BLINK_TICKS = 54;
/** Each blink hides the tanks this many ticks, then shows them as many: 3 blinks in `BLINK_TICKS`. */
export const BLINK_STEP = 9;
/** A nitro added by a radar's line fills its tank over this many ticks (spec 036 FR-002). */
export const REWARD_FILL_TICKS = 30;
/** The most tanks drawn: 2 kept and one draining. */
export const MAX_TANKS = NITRO_MAX + 1;

export type TanksHighlight = 'blinking' | 'still' | 'none';

export interface TanksView {
  /** Nitros kept, 0 to `NITRO_MAX`. */
  count: number;
  /** A nitro drains on the tick. */
  inUse: boolean;
  /** Its share left, 0 to 1; 0 with none in use. */
  share: number;
  /** Its seconds left, rounded up to a tenth, as the old text gave them. */
  secondsLeft: number;
  /** 2 kept: a canister gives nothing. */
  full: boolean;
  /** Tanks drawn: 2, or 3 while one drains with 2 kept. */
  tanks: number;
  /** Each tank's fill, 0 to 1, in drawn order; only the first `tanks` are drawn. */
  readonly fills: number[];
  /** The full pass's highlight now. */
  highlight: TanksHighlight;
  /** True on the ticks of a blink when the tanks are hidden. */
  blinkOff: boolean;
}

/** A view to write in place, made once (FR-008: nothing allocated per frame). */
export function createTanksView(): TanksView {
  return {
    count: 0,
    inUse: false,
    share: 0,
    secondsLeft: 0,
    full: false,
    tanks: NITRO_MAX,
    fills: new Array<number>(MAX_TANKS).fill(0),
    highlight: 'none',
    blinkOff: false,
  };
}

/**
 * Writes the tanks for `nitro` on `tick` into `out`: the kept nitros full, then the draining one,
 * then the empty places (FR-001); the highlight of the last full pass at `lastPass` (FR-003, FR-004);
 * the newest kept tank filling over `REWARD_FILL_TICKS` from a radar's nitro at `rewardTick`, at
 * once with Reduce effects (spec 036 FR-002).
 */
export function tanksView(
  out: TanksView,
  nitro: NitroState,
  tick: number,
  lastPass: number | null,
  reduced: boolean,
  rewardTick: number | null = null,
): TanksView {
  const left = nitroTicksLeft(nitro, tick);
  out.count = nitro.count;
  out.inUse = left > 0;
  out.share = left / NITRO_TICKS;
  out.secondsLeft = Math.ceil(left / 6) / 10;
  out.full = nitro.count >= NITRO_MAX;
  out.tanks = out.inUse && out.full ? MAX_TANKS : NITRO_MAX;
  for (let i = 0; i < MAX_TANKS; i++) {
    out.fills[i] = i < nitro.count ? 1 : i === nitro.count && out.inUse ? out.share : 0;
  }
  const filling = rewardTick === null || reduced ? -1 : tick - rewardTick;
  if (filling >= 0 && filling < REWARD_FILL_TICKS && nitro.count > 0) {
    out.fills[nitro.count - 1] = (filling + 1) / REWARD_FILL_TICKS;
  }
  const since = lastPass === null ? -1 : tick - lastPass;
  const on = since >= 0 && since < BLINK_TICKS;
  out.highlight = !on ? 'none' : reduced ? 'still' : 'blinking';
  out.blinkOff = out.highlight === 'blinking' && Math.floor(since / BLINK_STEP) % 2 === 0;
  return out;
}

/**
 * The tick from which the newest kept tank fills (spec 036 FR-002): the last pass's line tick when it
 * added a nitro, or null once the tanks no longer hold the count the line produced: a nitro pressed
 * on or after the line tick (the drained place would show the fill), or a canister taken beyond the
 * trap's place (the fill would land on the canister's tank).
 */
export function rewardFillTick(
  seed: number,
  pass: TrapPass | null,
  nitro: NitroState | null,
): number | null {
  if (pass === null || pass.reward === 0 || nitro === null) return null;
  if (nitro.start !== null && nitro.start >= pass.tick) return null;
  if (nitro.lastTaken !== null) {
    const roadDay = Math.floor(nitro.lastTaken / CANISTERS_PER_DAY);
    const taken = canisterOf(seed, roadDay, nitro.lastTaken % CANISTERS_PER_DAY);
    const trap = trapOf(seed, pass.roadDay);
    if (trap !== null && taken.place > trap.place) return null;
  }
  return pass.tick;
}

type Step = {
  readonly seed: number;
  readonly car: Pick<CarState, 'distance' | 'offset'>;
  readonly nitro: NitroState | null;
};

/** Searched around the step for a canister: the footprint's reach with room to spare. */
const PASS_WINDOW = 8;

/**
 * True when, on the step from `before` to `after`, the car's footprint starts to touch a canister it
 * does not collect because 2 are kept (FR-003): swept over on this tick, not touched from the previous
 * place alone, and not the canister just taken (which the footprint still touches after its pickup).
 */
export function fullPass(before: Step, after: Step): boolean {
  const nitro = after.nitro;
  if (nitro === null || nitro.count < NITRO_MAX) return false;
  const low = Math.min(before.car.distance, after.car.distance) - PASS_WINDOW;
  const high = Math.max(before.car.distance, after.car.distance) + PASS_WINDOW;
  for (const canister of canistersBetween(after.seed, low, high)) {
    if (canister.id === nitro.lastTaken) continue;
    if (
      touchesCanister(before.car, after.car, canister) &&
      !touchesCanister(before.car, before.car, canister)
    ) {
      return true;
    }
  }
  return false;
}

/** A mark lights with a pop of this many race ticks (spec 039 FR-003). */
export const MARK_POP_TICKS = 12;
/** After the fifth's pop, the five marks empty over this many race ticks. */
export const MARK_EMPTY_TICKS = 12;

/** The five close-pass marks as drawn (spec 039 FR-003, plan D7), written in place. */
export interface CloseMarksView {
  /** Marks drawn lit, 0 to `CLOSE_PER_NITRO`. */
  lit: number;
  /** The index of the mark popping, −1 for none. */
  pop: number;
  /** The pop's progress, 0 to 1 (0 with none). */
  popShare: number;
  /** 0 to 1 while the fifth's marks empty, else 0. */
  emptying: number;
  /** 2 kept and no emptying under way: "FULL" takes the slot. */
  full: boolean;
  /** The marks stand in the slot. */
  shown: boolean;
}

export function createCloseMarksView(): CloseMarksView {
  return { lit: 0, pop: -1, popShare: 0, emptying: 0, full: false, shown: true };
}

/**
 * Writes the marks for `close` and `nitro` on `tick` into `out` (plan D7): the marks lit, the newest
 * popping for `MARK_POP_TICKS`; on the fifth all five lit for the pop, then emptying over
 * `MARK_EMPTY_TICKS`; with Reduce effects no pop and no fade, the fifth's five dark at once after 12
 * ticks. `full` once 2 are kept and no emptying is under way.
 */
export function closeMarksView(
  out: CloseMarksView,
  close: CloseState | null,
  nitro: NitroState,
  tick: number,
  reduced: boolean,
): CloseMarksView {
  const last = close?.last ?? null;
  const since = last === null ? -1 : tick - last.tick;
  out.lit = close?.marks ?? 0;
  out.pop = -1;
  out.popShare = 0;
  out.emptying = 0;
  let emptyingUnderWay = false;
  if (last !== null && last.lit > 0 && since >= 0) {
    const popping = since < MARK_POP_TICKS;
    if (last.lit === CLOSE_PER_NITRO) {
      const end = reduced ? MARK_POP_TICKS : MARK_POP_TICKS + MARK_EMPTY_TICKS;
      if (since < end) {
        emptyingUnderWay = true;
        out.lit = CLOSE_PER_NITRO;
        if (!popping) out.emptying = (since - MARK_POP_TICKS + 1) / MARK_EMPTY_TICKS;
      }
    }
    if (popping && !reduced && (last.lit === out.lit || emptyingUnderWay)) {
      out.pop = last.lit - 1;
      out.popShare = (since + 1) / MARK_POP_TICKS;
    }
  }
  out.full = nitro.count >= NITRO_MAX && !emptyingUnderWay;
  out.shown = !out.full;
  return out;
}

/**
 * The tick from which the newest kept tank fills after a fifth close pass added its nitro (plan D7):
 * the pass's tick, or null once the tanks no longer hold the count it produced: a nitro pressed on or
 * after it, or a canister taken after it (its place within the road the car could have covered since,
 * so a canister taken just before may count as after: the tank then shows full at once).
 */
export function closeFillTick(
  seed: number,
  close: CloseState | null,
  nitro: NitroState | null,
  tick: number,
  carDistance: number,
): number | null {
  const last = close?.last ?? null;
  if (last === null || last.lit !== CLOSE_PER_NITRO || nitro === null) return null;
  if (tick - last.tick >= REWARD_FILL_TICKS) return null;
  if (nitro.start !== null && nitro.start >= last.tick) return null;
  if (nitro.lastTaken !== null) {
    const roadDay = Math.floor(nitro.lastTaken / CANISTERS_PER_DAY);
    const taken = canisterOf(seed, roadDay, nitro.lastTaken % CANISTERS_PER_DAY);
    const covered = ((tick - last.tick) * NITRO_SPEED) / TICKS_PER_SECOND + CANISTER_SIZE;
    if (taken.place >= carDistance - covered) return null;
  }
  return last.tick;
}
