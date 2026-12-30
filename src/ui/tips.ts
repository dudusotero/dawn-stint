/**
 * The two tips of a first race (spec 007 FR-004, research R5): how to steer and brake with the
 * controls in use for the race's first 4 s, then how many vehicles to overtake before the next
 * sunrise for the next 4 s, counted in race ticks so a paused race holds the tip. They are due when
 * no race has ended on the device yet (no best result kept). Pure: `tips-dom.ts` draws them.
 */
import type { BrakeSide } from './settings';
import { TEXT, type Language } from './text';

/** Each tip shows for 4 s of race time: 240 ticks. */
export const TIP_TICKS = 240;

export type TipId = 'controls' | 'target';

/** The tip at the race's `tick`, or null; always null when the tips are not `due`. */
export function tipAt(tick: number, due: boolean): TipId | null {
  if (!due || tick < 0) return null;
  if (tick < TIP_TICKS) return 'controls';
  if (tick < 2 * TIP_TICKS) return 'target';
  return null;
}

/**
 * The tip's text: the keyboard's controls with touch off, the joystick's side with touch on (the
 * other side from the brake), and the day's `target` in the second.
 */
export function tipText(
  id: TipId,
  language: Language,
  touch: boolean,
  brakeSide: BrakeSide,
  target: number,
): string {
  const text = TEXT[language];
  if (id === 'target') return text.tipTarget.replace('{n}', String(target));
  if (!touch) return text.tipKeys;
  return text.tipTouch.replace(
    '{side}',
    brakeSide === 'left' ? text.tipSideRight : text.tipSideLeft,
  );
}

/** The tip's font size, CSS px (at least 16, FR-004). */
export const TIP_PX = 18;
/** The widest a tip gets, and its distance from the sides and from the horizon band. */
export const TIP_MAX_WIDTH = 560;
export const TIP_EDGE = 12;
export const TIP_GAP = 8;
/** The bottom of the horizon band as a share of the height (spec 001: 0.15 to 0.20). */
export const HORIZON_BAND_BOTTOM = 0.2;

export interface TipLayout {
  readonly left: number;
  readonly top: number;
  /** The tip's box width; its text wraps inside it. */
  readonly width: number;
  readonly fontPx: number;
}

/** Centred under the horizon band (and under `horizonY` if lower), within the screen's sides. */
export function tipLayout(
  viewport: { width: number; height: number },
  horizonY: number,
  safe = { left: 0, top: 0, right: viewport.width, bottom: viewport.height },
): TipLayout {
  // Inside the safe area (spec 040 FR-006).
  const width = Math.min(TIP_MAX_WIDTH, safe.right - safe.left - 2 * TIP_EDGE);
  return {
    left: (safe.left + safe.right - width) / 2,
    top: Math.max(horizonY, HORIZON_BAND_BOTTOM * viewport.height, safe.top) + TIP_GAP,
    width,
    fontPx: TIP_PX,
  };
}
