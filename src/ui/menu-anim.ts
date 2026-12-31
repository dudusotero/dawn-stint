/**
 * The menu buttons' animations as pure functions of time (data-model.md "Button poses", research
 * R8): the entrance, the highlight, the press and the leave at Play. The DOM adapter turns a pose
 * into `transform`, `opacity` and `filter` and writes it only while the pose is unsettled.
 */

export interface ButtonPose {
  readonly opacity: number;
  /** CSS px up (negative is down). */
  readonly liftPx: number;
  readonly tiltDeg: number;
  readonly scale: number;
  readonly brightness: number;
  /** Every running animation has reached its end pose. */
  readonly settled: boolean;
}

export interface ButtonTimes {
  /** The button's place in its screen's order, which staggers the entrance. */
  readonly index: number;
  readonly sinceOpenMs: number;
  readonly sinceHighlightMs: number | null;
  readonly sincePressMs: number | null;
  readonly leavingMs: number | null;
  readonly reducedMotion: boolean;
  /** How much of the highlight's lift and tilt this button gets (`highlightShare`); all when absent. */
  readonly highlightShare?: number;
}

/** Eight buttons, the most a screen has, come in within a second (spec 003 US2-1). */
export const ENTRANCE_STAGGER_MS = 100;
export const ENTRANCE_MS = 300;
export const HIGHLIGHT_MS = 150;
export const PRESS_MS = 120;
export const LEAVE_MS = 250;

/**
 * Whether the menu drawn now is leaving: the screen on top is the race or the online screen, which
 * draw their own picture, while a menu screen is still drawn. A leaving menu keeps the layout and
 * the labels it had until it is gone (spec 051, issue #212's point 1: the result's buttons stand
 * still while they fade into the lobby).
 */
export function menuLeaving(onTop: string, drawn: string | null): boolean {
  return drawn !== null && (onTop === 'race' || onTop === 'online');
}

const ENTRANCE_DROP_PX = 24;
const HIGHLIGHT_LIFT_PX = 6;
const HIGHLIGHT_TILT_DEG = -3;
const HIGHLIGHT_BRIGHTNESS = 0.15;
const PRESS_SCALE = 0.04;
const PRESS_DROP_PX = 2;
const PRESS_BRIGHTNESS = 0.1;
const LEAVE_DROP_PX = 24;
const TILT_RAD = (Math.abs(HIGHLIGHT_TILT_DEG) * Math.PI) / 180;
/** What a highlighted button leaves free under whatever is above it (spec 046 FR-001). */
export const HIGHLIGHT_CLEAR_PX = 2;

/**
 * The most a settled highlighted button of this size reaches above its settled rect (spec 044):
 * the lift plus the tilt's rise of a top corner about the centre, with `share` of both. UI code, so
 * `Math.sin` is fine.
 */
export function highlightRise(width: number, share = 1): number {
  return HIGHLIGHT_LIFT_PX * share + (width / 2) * Math.sin(TILT_RAD * share);
}

/**
 * How much of the highlight's lift and tilt a button of this width gets with `room` px free above it
 * (spec 046 FR-002): all of both, or the share that leaves `HIGHLIGHT_CLEAR_PX` free.
 */
export function highlightShare(width: number, room: number): number {
  // The tilt's arc, never less than its rise, so the share never passes the room.
  return Math.min(1, (room - HIGHLIGHT_CLEAR_PX) / (HIGHLIGHT_LIFT_PX + (width / 2) * TILT_RAD));
}

const clamp01 = (x: number): number => (x <= 0 ? 0 : x >= 1 ? 1 : x);
const easeOut = (p: number): number => 1 - (1 - p) * (1 - p);
/** Turns −0 into 0, so a pose at rest compares equal to the neutral one. */
const plain = (x: number): number => x + 0;
/** 0 → 1 → 0 over the press: down, then back. */
const dip = (p: number): number => (p < 0.5 ? p * 2 : (1 - p) * 2);

export function buttonPose(times: ButtonTimes): ButtonPose {
  const entranceRaw = (times.sinceOpenMs - times.index * ENTRANCE_STAGGER_MS) / ENTRANCE_MS;
  const entrance = easeOut(clamp01(entranceRaw));
  const highlight =
    times.sinceHighlightMs === null ? 0 : easeOut(clamp01(times.sinceHighlightMs / HIGHLIGHT_MS));
  const press = times.sincePressMs === null ? 0 : dip(clamp01(times.sincePressMs / PRESS_MS));
  const leave = times.leavingMs === null ? 0 : clamp01(times.leavingMs / LEAVE_MS);

  const settled =
    entranceRaw >= 1 &&
    (times.sinceHighlightMs === null || times.sinceHighlightMs >= HIGHLIGHT_MS) &&
    (times.sincePressMs === null || times.sincePressMs >= PRESS_MS) &&
    (times.leavingMs === null || times.leavingMs >= LEAVE_MS);

  const lean = highlight * (times.highlightShare ?? 1);
  const opacity = entrance * (1 - leave);
  const brightness = 1 + HIGHLIGHT_BRIGHTNESS * highlight + PRESS_BRIGHTNESS * press;
  if (times.reducedMotion) {
    return { opacity, liftPx: 0, tiltDeg: 0, scale: 1, brightness, settled };
  }
  return {
    opacity,
    liftPx: plain(
      -ENTRANCE_DROP_PX * (1 - entrance) +
        HIGHLIGHT_LIFT_PX * lean -
        PRESS_DROP_PX * press -
        LEAVE_DROP_PX * leave,
    ),
    tiltDeg: plain(HIGHLIGHT_TILT_DEG * lean),
    scale: 1 - PRESS_SCALE * press,
    brightness,
    settled,
  };
}
