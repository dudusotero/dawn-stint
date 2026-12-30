/**
 * The ghost's record of one try of the race of the day (spec 043 FR-003, research R3): the car's
 * places along the road by race tick, kept beside the race and never in `RaceState`. A tick is kept
 * only when the straight line from the last kept tick would miss a tick in between by more than
 * 5 cm along or across, or 60 ticks have passed, so a crash or a push is kept as it happened. Places,
 * never keys: a new version of the game never breaks a ghost. Pure.
 */

/** How far a straight line between kept ticks may miss the car, along or across, in metres. */
export const KEEP_TOLERANCE = 0.05;
/** The most ticks between two kept ticks. */
export const MAX_GAP = 60;
const TICKS_PER_SECOND = 60;

/** Kept ticks: distance and offset in centimetres, heading in milliradians, all integers. */
export interface Track {
  /** Strictly increasing from 0; the last is the try's end tick. */
  readonly t: readonly number[];
  readonly d: readonly number[];
  readonly x: readonly number[];
  readonly h: readonly number[];
}

export interface TrackPlace {
  readonly distance: number;
  readonly offset: number;
  readonly heading: number;
  /** Metres per second along the road, from the kept ticks around. */
  readonly speed: number;
}

interface Sample {
  readonly tick: number;
  readonly distance: number;
  readonly offset: number;
  readonly heading: number;
}

export interface GhostRecorder {
  readonly t: number[];
  readonly d: number[];
  readonly x: number[];
  readonly h: number[];
  /** The ticks after the last kept one, not kept yet (at most `MAX_GAP`). */
  pending: Sample[];
}

/** The car's place as the race gives it. */
export interface CarPlace {
  readonly distance: number;
  readonly offset: number;
  readonly heading: number;
}

export function createRecorder(): GhostRecorder {
  return { t: [], d: [], x: [], h: [], pending: [] };
}

const cm = (metres: number): number => Math.round(metres * 100);

function keep(recorder: GhostRecorder, sample: Sample): void {
  recorder.t.push(sample.tick);
  recorder.d.push(cm(sample.distance));
  recorder.x.push(cm(sample.offset));
  recorder.h.push(Math.round(sample.heading * 1000));
}

/** The straight line from the last kept tick (as it will be read back) to `to` meets every pending tick. */
function fits(recorder: GhostRecorder, to: Sample): boolean {
  const last = recorder.t.length - 1;
  const t0 = recorder.t[last]!;
  const d0 = recorder.d[last]! / 100;
  const x0 = recorder.x[last]! / 100;
  const d1 = cm(to.distance) / 100;
  const x1 = cm(to.offset) / 100;
  const span = to.tick - t0;
  for (const s of recorder.pending) {
    const k = (s.tick - t0) / span;
    if (Math.abs(d0 + (d1 - d0) * k - s.distance) > KEEP_TOLERANCE) return false;
    if (Math.abs(x0 + (x1 - x0) * k - s.offset) > KEEP_TOLERANCE) return false;
  }
  return true;
}

/** Records the car at `tick`; ticks come in increasing order, the start's first. */
export function record(recorder: GhostRecorder, car: CarPlace, tick: number): void {
  const sample: Sample = {
    tick,
    distance: car.distance,
    offset: car.offset,
    heading: car.heading,
  };
  const last = recorder.t[recorder.t.length - 1];
  if (last === undefined) {
    keep(recorder, sample);
    return;
  }
  const newest = recorder.pending[recorder.pending.length - 1];
  if (tick <= (newest?.tick ?? last)) return;
  if (newest !== undefined && (tick - last > MAX_GAP || !fits(recorder, sample))) {
    keep(recorder, newest);
    recorder.pending = [];
  }
  recorder.pending.push(sample);
}

/** The track of the try, ending on its last recorded tick; null with fewer than two ticks. */
export function finish(recorder: GhostRecorder): Track | null {
  const newest = recorder.pending[recorder.pending.length - 1];
  const t = [...recorder.t];
  const d = [...recorder.d];
  const x = [...recorder.x];
  const h = [...recorder.h];
  if (newest !== undefined) {
    t.push(newest.tick);
    d.push(cm(newest.distance));
    x.push(cm(newest.offset));
    h.push(Math.round(newest.heading * 1000));
  }
  return t.length >= 2 ? { t, d, x, h } : null;
}

/** The track's end tick. */
export const trackEnd = (track: Track): number => track.t[track.t.length - 1] ?? 0;

/** The place at a tick, fractional or not: linear between kept ticks, held at the start and the end. */
export function trackAt(track: Track, tick: number): TrackPlace {
  const { t, d, x, h } = track;
  const lastIndex = t.length - 1;
  const at = Math.min(Math.max(tick, 0), t[lastIndex]!);
  // The last kept tick at or before `at`.
  let lo = 0;
  let hi = lastIndex;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (t[mid]! <= at) lo = mid;
    else hi = mid;
  }
  const i = Math.min(lo, lastIndex - 1);
  const span = t[i + 1]! - t[i]!;
  const k = (at - t[i]!) / span;
  const lerp = (values: readonly number[]) => values[i]! + (values[i + 1]! - values[i]!) * k;
  return {
    distance: lerp(d) / 100,
    offset: lerp(x) / 100,
    heading: lerp(h) / 1000,
    speed: ((d[i + 1]! - d[i]!) / 100 / span) * TICKS_PER_SECOND,
  };
}

const deltas = (values: readonly number[]): number[] =>
  values.map((v, i) => (i === 0 ? v : v - values[i - 1]!));

const sums = (values: readonly number[]): number[] => {
  const out: number[] = [];
  let total = 0;
  for (const v of values) out.push((total += v));
  return out;
};

/** The track as saved: each array delta-coded (the first value, then the differences). */
export function encodeTrack(track: Track): Track {
  return { t: deltas(track.t), d: deltas(track.d), x: deltas(track.x), h: deltas(track.h) };
}

export function decodeTrack(saved: Track): Track {
  return { t: sums(saved.t), d: sums(saved.d), x: sums(saved.x), h: sums(saved.h) };
}
