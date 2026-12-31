/**
 * Close passes in a row (spec 052 FR-001): close passes at most `CHAIN_TICKS` apart form a chain;
 * 4 s without one or a crash ends it. The chain lives in `RaceState.close` beside the marks and
 * gives nothing: the marks and nitros stay spec 039's. Pure functions and plain data only.
 */
import type { CloseState, FoundPass } from './close-passes';

/** The longest gap, in ticks, between two links of one chain (4 s). */
export const CHAIN_TICKS = 240;
/** The sound's step in semitones for links 1 to 5; every later link takes the last. */
export const CHAIN_STEPS: readonly number[] = [0, 2, 4, 7, 9];
/** The chain that earns "Thread the needle". */
export const NEEDLE_NEEDED = 6;

/** The chain running now: `length` 0 and `last` null when none runs. */
export interface ChainNow {
  readonly length: number;
  /** The last link's tick. */
  readonly last: number | null;
}

/** The last chain that ended in the race. */
export interface EndedChain {
  readonly length: number;
  /** The tick it ended on. */
  readonly tick: number;
  readonly by: 'time' | 'crash';
}

export const NO_CHAIN: ChainNow = { length: 0, last: null };

/** The sound's step (semitones) of a link: 0, 2, 4, 7, 9, then 9; 0 for no link. */
export function chainStepOf(link: number): number {
  if (link <= 0) return 0;
  return CHAIN_STEPS[Math.min(link, CHAIN_STEPS.length) - 1] as number;
}

/**
 * The highest link made on `tick`, or 0 when no close pass counted then: the chain's length when its
 * last link is that tick, else the length of a chain a crash ended on that same tick right after it.
 */
export function linkOnTick(close: CloseState, tick: number): number {
  if (close.last === null || close.last.tick !== tick) return 0;
  if (close.chain.last === tick) return close.chain.length;
  const ended = close.ended;
  return ended !== null && ended.tick === tick && ended.by === 'crash' ? ended.length : 0;
}

/**
 * The chain after a tick (after `chargeClose`), in this order: the end by time, the tick's close
 * passes in id order, then the crash (spec 052 clarifications 1 to 3). The same object comes back
 * when nothing changes.
 */
export function chainStep(
  close: CloseState,
  found: readonly FoundPass[],
  tick: number,
  crashed: boolean,
): CloseState {
  let chain = close.chain;
  let ended = close.ended;
  if (chain.last !== null && tick - chain.last > CHAIN_TICKS) {
    ended = { length: chain.length, tick, by: 'time' };
    chain = NO_CHAIN;
  }
  if (found.length > 0) chain = { length: chain.length + found.length, last: tick };
  if (crashed && chain.length > 0) {
    ended = { length: chain.length, tick, by: 'crash' };
    chain = NO_CHAIN;
  }
  if (chain === close.chain && ended === close.ended) return close;
  return { ...close, chain, ended };
}
