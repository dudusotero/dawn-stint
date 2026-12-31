/**
 * The front of clouds that closes the sky before the snow (spec 053 FR-004 to FR-006, plan D6 to
 * D10): three strips of flat, low-poly cloud (far, middle, near) whose tops are the outline of a row
 * of round caps (the maximum of a row of circles), built once from fixed seeds. They rise from
 * behind the horizon while the sky closes, rest over the sky while it is closed, and go on up and
 * away over the top of the screen while it opens, so the clear sky shows first at the horizon. They
 * drift slowly to the left only (never with Reduce effects), counted from the close's start, so a
 * strip overhangs only on the side it drifts away from.
 *
 * Units are the sky's band: height 0 is the horizon line and 1 the top of the screen; x is measured
 * in the same band heights from the screen's left edge. Pure, no Three.js: Vitest tests it.
 */
import { createRng, nextFloat } from '../core/rng';
import type { FrontPhase } from './closed-sky';

export type LayerName = 'far' | 'middle' | 'near';

export interface FrontLayer {
  readonly name: LayerName;
  /** The outline's mean height while the sky is closed. */
  readonly rest: number;
  /** The round tops' radius. */
  readonly radius: number;
  /** The layer's tone: the closed tone's top (0) to its horizon (1). */
  readonly tone: number;
  readonly opacity: number;
  /** Band heights per second, to the left. */
  readonly drift: number;
  /** The share at which it has arrived (closing) or gone (opening). */
  readonly done: number;
  /** The seed of its circles. */
  readonly seed: number;
}

/** Far to near: the far layer closes the whole sky; the nearer ones rest lower, so their tops show on it. */
export const FRONT_LAYERS: readonly FrontLayer[] = Object.freeze([
  {
    name: 'far',
    rest: 1.35,
    radius: 0.3,
    tone: 0.92,
    opacity: 1,
    drift: 0.01,
    done: 1,
    seed: 0x0c10_0d11,
  },
  {
    name: 'middle',
    rest: 0.72,
    radius: 0.24,
    tone: 0.62,
    opacity: 0.62,
    drift: 0.018,
    done: 0.95,
    seed: 0x0c10_0d29,
  },
  {
    name: 'near',
    rest: 0.4,
    radius: 0.18,
    tone: 0.38,
    opacity: 0.5,
    drift: 0.028,
    done: 0.9,
    seed: 0x0c10_0d47,
  },
]);

/** Where a layer's highest top starts and its ending: just under the horizon line. */
export const LOW = -0.05;
/** From the outline's mean down to the underside. */
export const TALL = 1.9;
/** The outline's mean once gone: the underside is then above the top of the screen. */
export const GONE = 1 + TALL + 0.2;
/** The strips' left end, left of the screen's left edge, before any drift. */
export const START_LEFT = -0.5;
/**
 * The most seconds a front can show: a close of 12 s, a stretch of 25 s with its ramps of 10 s and
 * an opening of 12 s.
 */
export const LONGEST_FRONT_S = 59;
/**
 * The strips' length: a screen up to 3.6 times as wide as high (band heights at the race's horizon)
 * plus the near layer's drift over the longest front, and a margin.
 */
export const STRIP_LENGTH = 24;
/** The sun's disc strength once wholly behind the far layer. */
export const SUN_COVERED = 0.4;
/** The underside's two waves: heights in band units and their wave numbers. */
const UNDERSIDE_WAVE = Object.freeze([
  [0.09, 1.3],
  [0.05, 3.1],
] as const);

/** A layer's outline built once: tops and underside relative to the outline's mean. */
export interface Outline {
  /** Sample spacing along the strip. */
  readonly step: number;
  /** Heights of the top at x = i × step, relative to the mean. */
  readonly tops: Float64Array;
  /** Heights of the underside at the same x, relative to the mean. */
  readonly under: Float64Array;
  /** The highest top, relative to the mean. */
  readonly peak: number;
  /** The lowest top, relative to the mean. */
  readonly lowest: number;
  /** The circles the top is the maximum of (x, centre height, radius; raw, not relative). */
  readonly circles: readonly { readonly x: number; readonly y: number; readonly r: number }[];
  /** The raw mean the tops are relative to. */
  readonly mean: number;
}

const outlines = new Map<LayerName, Outline>();

/** The layer's outline: the maximum of a row of circles, sampled every radius / 4 (low-poly). */
export function outlineOf(layer: FrontLayer): Outline {
  const known = outlines.get(layer.name);
  if (known) return known;
  const rng = createRng(layer.seed);
  const circles: { x: number; y: number; r: number }[] = [];
  for (let x = -1; x < STRIP_LENGTH + 1;) {
    const r = layer.radius * (0.7 + 1.1 * nextFloat(rng));
    circles.push({ x, y: -0.9 * layer.radius * nextFloat(rng), r });
    x += r * (0.75 + 0.5 * nextFloat(rng));
  }
  const step = layer.radius / 4;
  const n = Math.ceil(STRIP_LENGTH / step) + 1;
  const raw = new Float64Array(n);
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const x = i * step;
    let top = -2 * layer.radius;
    for (const c of circles) {
      const d = x - c.x;
      if (Math.abs(d) < c.r) top = Math.max(top, c.y + Math.sqrt(c.r * c.r - d * d));
    }
    raw[i] = top;
    sum += top;
  }
  const mean = sum / n;
  const tops = new Float64Array(n);
  const under = new Float64Array(n);
  let peak = -Infinity;
  let lowest = Infinity;
  for (let i = 0; i < n; i++) {
    const x = i * step;
    const top = (raw[i] ?? 0) - mean;
    tops[i] = top;
    peak = Math.max(peak, top);
    lowest = Math.min(lowest, top);
    let wave = -TALL;
    for (const [height, k] of UNDERSIDE_WAVE) wave += height * Math.sin(x * k + layer.seed);
    under[i] = wave;
  }
  const outline: Outline = { step, tops, under, peak, lowest, circles, mean };
  outlines.set(layer.name, outline);
  return outline;
}

/**
 * The rise's curve, `1 − (1 − u)^RISE_POWER`: fast at first, so the first tops clear the ridge
 * early, yet never faster than 0.01 of the band per frame on the shortest (5 s) close.
 */
export const RISE_POWER = 1.6;
export function rise(u: number): number {
  return 1 - Math.pow(1 - u, RISE_POWER);
}

/** Slow at first, so the clear sky shows first at the horizon. */
export function leave(u: number): number {
  return u * u;
}

/** The outline's mean height where it starts to rise: its highest top at `LOW`. */
export function startTop(layer: FrontLayer): number {
  return LOW - outlineOf(layer).peak;
}

/** The outline's mean height at a phase and share; NaN while hidden (`none`). */
export function layerTop(layer: FrontLayer, phase: FrontPhase, share: number): number {
  switch (phase) {
    case 'closing': {
      const from = startTop(layer);
      return from + (layer.rest - from) * rise(Math.min(1, share / layer.done));
    }
    case 'closed':
      return layer.rest;
    case 'opening':
      return layer.rest + (GONE - layer.rest) * leave(Math.min(1, (1 - share) / layer.done));
    default:
      return Number.NaN;
  }
}

/** The layer's sideways offset, band heights: always to the left, none with Reduce effects. */
export function layerOffset(layer: FrontLayer, closeSeconds: number, reduced: boolean): number {
  return reduced ? 0 : -layer.drift * Math.max(0, closeSeconds);
}

/** The strip's left end on screen for an offset. */
export function stripLeft(offset: number): number {
  return START_LEFT + offset;
}

/** A sampled height of the outline at strip-local `local`, interpolated. */
function sample(values: Float64Array, step: number, local: number): number {
  const f = Math.max(0, Math.min(values.length - 1, local / step));
  const i = Math.floor(f);
  const a = values[i] ?? 0;
  const b = values[Math.min(values.length - 1, i + 1)] ?? a;
  return a + (b - a) * (f - i);
}

/** The top of the layer's body over screen x (band units), absolute; NaN while hidden. */
export function topAt(
  layer: FrontLayer,
  x: number,
  phase: FrontPhase,
  share: number,
  offset: number,
): number {
  const o = outlineOf(layer);
  return layerTop(layer, phase, share) + sample(o.tops, o.step, x - stripLeft(offset));
}

/** The underside of the layer's body over screen x, absolute; NaN while hidden. */
export function undersideAt(
  layer: FrontLayer,
  x: number,
  phase: FrontPhase,
  share: number,
  offset: number,
): number {
  const o = outlineOf(layer);
  return layerTop(layer, phase, share) + sample(o.under, o.step, x - stripLeft(offset));
}

/** Whether the layer's body covers the point (x, height) on screen. */
export function coverAt(
  layer: FrontLayer,
  x: number,
  height: number,
  phase: FrontPhase,
  share: number,
  offset: number,
): boolean {
  if (phase === 'none') return false;
  return (
    height <= topAt(layer, x, phase, share, offset) &&
    height >= undersideAt(layer, x, phase, share, offset)
  );
}

/** The sun's disc in band units: centre x and height, radius. */
export interface DiscBand {
  readonly x: number;
  readonly y: number;
  readonly r: number;
}

/**
 * The share of the sun's disc under the far layer: 0 until the far layer's outline reaches the
 * disc's lowest point, 1 once its lowest top across the disc is above the disc's highest point;
 * while opening, its underside uncovers the disc the same way from below.
 */
export function sunCover(disc: DiscBand, phase: FrontPhase, share: number, offset: number): number {
  if (phase === 'none') return 0;
  const far = FRONT_LAYERS[0] as FrontLayer;
  const o = outlineOf(far);
  const samples = Math.max(2, Math.ceil((2 * disc.r) / o.step) + 1);
  let lowTop = Infinity;
  let highUnder = -Infinity;
  for (let i = 0; i < samples; i++) {
    const x = disc.x - disc.r + (2 * disc.r * i) / (samples - 1);
    lowTop = Math.min(lowTop, topAt(far, x, phase, share, offset));
    highUnder = Math.max(highUnder, undersideAt(far, x, phase, share, offset));
  }
  const span = 2 * disc.r;
  const fromTop = (lowTop - (disc.y - disc.r)) / span;
  const fromUnder = (disc.y + disc.r - highUnder) / span;
  return Math.max(0, Math.min(1, fromTop, fromUnder));
}

/** The sun disc's strength (its opacity) for a cover. */
export function sunStrength(cover: number): number {
  return 1 - (1 - SUN_COVERED) * cover;
}

/** The front's meshes drawn at a phase: all three while it shows, none otherwise. */
export function frontMeshesShown(phase: FrontPhase): number {
  return phase === 'none' ? 0 : FRONT_LAYERS.length;
}

/** The highest top of any shown layer over the screen's width (band units); NaN while hidden. */
export function highestTop(
  width: number,
  phase: FrontPhase,
  share: number,
  offsets: readonly number[],
): number {
  if (phase === 'none') return Number.NaN;
  let best = -Infinity;
  FRONT_LAYERS.forEach((layer, i) => {
    const o = outlineOf(layer);
    const offset = offsets[i] ?? 0;
    for (let x = 0; x <= width; x += o.step / 2) {
      best = Math.max(best, topAt(layer, x, phase, share, offset));
    }
  });
  return best;
}
