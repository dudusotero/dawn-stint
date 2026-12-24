/**
 * The nitro's look (spec 033 FR-005, FR-007; plan D12, D13), pure: everything follows the drawn
 * car's speed, so it eases in over the gain (about 1 s) and out over the return (about 1.85 s)
 * with no clock of its own. Presentation only: no rule reads it.
 */
import { TOP_SPEED } from '../core/car';
import { NITRO_SPEED } from '../core/nitro';
import { speedShown } from '../core/police';

/** The camera's pull-back at the full share: +10 % of its distance, +5 % with Reduce effects. */
export const WIDEN_MAX = 0.1;
export const WIDEN_REDUCED = 0.05;
/** The flames' size with Reduce effects, as a share of their full size (no glow then). */
export const FLAME_REDUCED = 0.6;
/** The speed lines at the full share, and with Reduce effects (at half the opacity). */
export const SPEED_LINES = 24;
export const SPEED_LINES_REDUCED = 10;
export const SPEED_LINE_OPACITY = 0.55;
/** The share of the screen's width each side where the lines stay, never over the road. */
export const SPEED_LINE_BAND = 0.12;

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/** 0 at the top speed or less, 1 at the nitro's speed: the share every part of the look follows. */
export function boostShare(speed: number): number {
  return clamp01((speed - TOP_SPEED) / (NITRO_SPEED - TOP_SPEED));
}

/**
 * The flames' size from 0 to 1 for a car at `speed` (the player's drawn car or a ghost's status):
 * none at 200 km/h shown or less, growing with the speed above it (FR-007).
 */
export function flameSize(speed: number, reduced = false): number {
  if (speedShown(speed) <= 200) return 0;
  const share = boostShare(speed);
  return (0.4 + 0.6 * share) * (reduced ? FLAME_REDUCED : 1);
}

/** The camera's distance factor, 1 to 1.10 (1.05 with Reduce effects). */
export function widenFor(speed: number, reduced = false): number {
  return 1 + boostShare(speed) * (reduced ? WIDEN_REDUCED : WIDEN_MAX);
}

/** One streak in CSS px, and its opacity. */
export interface SpeedLine {
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
  readonly opacity: number;
}

/** A fixed unsigned 32-bit mix of a line's index, so every line keeps its own place. */
function lineHash(i: number, salt: number): number {
  let h = Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(salt, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * The speed lines for a viewport, below the horizon line in the outer `SPEED_LINE_BAND` of each
 * side only (FR-005: never over the road and the traffic ahead). Each line has a fixed place
 * across and streaks down the screen as the car rolls on (`distance`, metres), so it moves with
 * the drive and stands still with it; the count and the opacity follow the share.
 */
export function speedLines(
  speed: number,
  distance: number,
  width: number,
  height: number,
  horizonY: number,
  reduced = false,
): SpeedLine[] {
  const share = boostShare(speed);
  if (share <= 0 || width <= 0 || height <= horizonY) return [];
  const count = Math.ceil((reduced ? SPEED_LINES_REDUCED : SPEED_LINES) * share);
  const opacity = SPEED_LINE_OPACITY * share * (reduced ? 0.5 : 1);
  const band = width * SPEED_LINE_BAND;
  const span = height - horizonY;
  const length = span * (0.08 + 0.1 * share);
  const lines: SpeedLine[] = [];
  for (let i = 0; i < count; i++) {
    const left = i % 2 === 0;
    const across = lineHash(i, 1) * band;
    const x = left ? across : width - across;
    // Down the screen at 2 % of the span per metre rolled, each line from its own phase.
    const t = (lineHash(i, 2) + distance * 0.02) % 1;
    const y1 = horizonY + t * span;
    const y2 = Math.min(height, y1 + length);
    // Leaning outward as it falls, as if from the middle of the road.
    const lean = (left ? -1 : 1) * (y2 - y1) * 0.25;
    const x2 = left ? Math.max(0, x + lean) : Math.min(width, x + lean);
    lines.push({ x1: x, y1, x2, y2, opacity });
  }
  return lines;
}
