/**
 * The touch controls' numbers and places (spec 006 FR-002, FR-003, FR-006; data-model.md): the
 * joystick's steering from the finger's horizontal distance, the ring's centre kept inside the safe
 * area and below the horizon, and the brake button's rectangle. Pure: the reducer
 * (`src/input/touch.ts`) and the DOM adapter (`touch-dom.ts`) use them, and the tests check them.
 * CSS px from the viewport's top left.
 */
import { STEER_MAX } from '../core/car';
import type { BrakeSide } from './settings';

export const RING_RADIUS = 56;
export const KNOB_RADIUS = 24;
export const DEAD_ZONE = 8;
export const BRAKE_SIZE = 88;
export const BRAKE_EDGE = 16;
/** The nitro button (spec 033 FR-004): this size, above the brake, this far from it. */
export const NITRO_SIZE = 64;
export const NITRO_GAP = 12;

/** A rectangle in CSS px. */
export interface Box {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

/** A rectangle as the debug snapshot reports it. */
export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** What the controls need of the screen; rebuilt on every layout. */
export interface TouchArea {
  readonly width: number;
  readonly height: number;
  /** The window's inner area minus the device's safe-area insets. */
  readonly safe: Box;
  /** The race camera's horizon line. */
  readonly horizonY: number;
  /** The brake's side; the joystick answers on the other half. */
  readonly side: BrakeSide;
  /** The pause button, while there is one (spec 017 FR-002). */
  readonly pause?: Rect | null;
}

/**
 * The whole steering for a horizontal distance `dx` from the ring's centre (right positive): 0
 * within the dead zone, full at the ring's radius or beyond, linear in between, rounded with halves
 * away from zero.
 */
export function steerFor(dx: number): number {
  const distance = Math.abs(dx);
  if (distance <= DEAD_ZONE) return 0;
  const amount =
    distance >= RING_RADIUS
      ? STEER_MAX
      : Math.round((STEER_MAX * (distance - DEAD_ZONE)) / (RING_RADIUS - DEAD_ZONE));
  return amount === 0 ? 0 : dx < 0 ? -amount : amount;
}

/** The knob's horizontal distance from the centre: the finger's, up to the ring's radius. */
export function knobOffset(dx: number): number {
  return Math.min(RING_RADIUS, Math.max(-RING_RADIUS, dx));
}

function clamp(value: number, low: number, high: number): number {
  // A screen too small for the ring keeps it at the low edge rather than flipping.
  return Math.max(low, Math.min(high, value));
}

/**
 * The ring's centre for a finger landing at (x, y): moved only as much as needed to keep the whole
 * ring inside the safe area and wholly below the horizon line.
 */
export function joystickCentre(x: number, y: number, area: TouchArea): { x: number; y: number } {
  const { safe, horizonY } = area;
  return {
    x: clamp(x, safe.left + RING_RADIUS, safe.right - RING_RADIUS),
    y: clamp(y, Math.max(safe.top, horizonY) + RING_RADIUS, safe.bottom - RING_RADIUS),
  };
}

/** Whether a point lies on the joystick's half: the right one with the brake on the left. */
export function onJoystickHalf(x: number, area: TouchArea): boolean {
  return area.side === 'left' ? x >= area.width / 2 : x < area.width / 2;
}

/** The brake button: 88 px, 16 px from the safe area's bottom and its side's edge. */
export function brakeRect(area: TouchArea): Rect {
  const { safe } = area;
  const x = area.side === 'left' ? safe.left + BRAKE_EDGE : safe.right - BRAKE_EDGE - BRAKE_SIZE;
  return { x, y: safe.bottom - BRAKE_EDGE - BRAKE_SIZE, width: BRAKE_SIZE, height: BRAKE_SIZE };
}

/**
 * The nitro button: 64 px, directly above the brake, 12 px from it, on the brake's outer edge so it
 * keeps clear of the scoreboard under the car (spec 033 FR-004).
 */
export function nitroRect(area: TouchArea): Rect {
  const brake = brakeRect(area);
  return {
    x: area.side === 'left' ? brake.x : brake.x + BRAKE_SIZE - NITRO_SIZE,
    y: brake.y - NITRO_GAP - NITRO_SIZE,
    width: NITRO_SIZE,
    height: NITRO_SIZE,
  };
}

/**
 * Where the ring may reach past the middle of the screen, for a finger at the inner edge of the
 * joystick's half: what else goes on the brake's half keeps clear of it.
 */
export function ringOverhang(area: TouchArea): Rect {
  const { width, height, side } = area;
  const x = side === 'left' ? width / 2 - RING_RADIUS : width / 2;
  return { x, y: 0, width: RING_RADIUS, height };
}

export function inRect(rect: Rect, x: number, y: number): boolean {
  return x >= rect.x && x < rect.x + rect.width && y >= rect.y && y < rect.y + rect.height;
}

/** The area of a viewport with no insets (a computer, Playwright). */
export function plainArea(
  width: number,
  height: number,
  horizonY: number,
  side: BrakeSide,
): TouchArea {
  return { width, height, safe: { left: 0, top: 0, right: width, bottom: height }, horizonY, side };
}
