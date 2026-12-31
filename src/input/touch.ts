/**
 * The touch adapter (spec 006, research R1 and R2): turns fingers into the player's input command,
 * one per tick, the same plain value the keyboard gives. The finger bookkeeping is the pure
 * `reduceTouch`: the first finger on the joystick's half holds the joystick until it lifts, a
 * finger on the brake button presses it until it lifts, one that lands on the pause button (spec 017)
 * pauses when it lifts there, anything else does nothing. `createTouch`
 * listens to the window's pointer events of fingers only (never a mouse or a pen). Nothing touches
 * the DOM at import.
 */
import type { InputCommand } from '../core/race';
import {
  brakeRect,
  inRect,
  joystickCentre,
  knobOffset,
  nitroRect,
  onJoystickHalf,
  steerFor,
  type TouchArea,
} from '../ui/touch-layout';

export interface Joystick {
  readonly pointerId: number;
  readonly centreX: number;
  readonly centreY: number;
  readonly fingerX: number;
  readonly fingerY: number;
}

export interface TouchState {
  readonly joystick: Joystick | null;
  readonly brake: { readonly pointerId: number } | null;
  /** The finger that landed on the pause button, until it lifts. */
  readonly pause: { readonly pointerId: number } | null;
  /** The finger that landed on the nitro button (spec 033), until it lifts; its landing is the press. */
  readonly nitro?: { readonly pointerId: number } | null;
}

/** One finger's event, in CSS px of the viewport. */
export interface TouchEventLike {
  readonly phase: 'down' | 'move' | 'up' | 'cancel';
  readonly pointerId: number;
  readonly x: number;
  readonly y: number;
}

/** What touch asks of the next tick: `steer` null while no finger holds the joystick. */
export interface TouchCommand {
  readonly steer: number | null;
  readonly brake: boolean;
  /** A finger landed on the nitro button since the last tick (spec 033 FR-004). */
  readonly nitro?: boolean;
  /**
   * A finger is on the joystick (also inside its dead zone), the brake or the nitro button (spec 047
   * FR-002); absent when none is. The pause button's finger never counts.
   */
  readonly held?: boolean;
}

export const NO_TOUCH: TouchState = Object.freeze({ joystick: null, brake: null, pause: null });

export function reduceTouch(state: TouchState, event: TouchEventLike, area: TouchArea): TouchState {
  const { phase, pointerId, x, y } = event;
  const { joystick, brake, pause } = state;
  switch (phase) {
    case 'down': {
      if (area.pause && inRect(area.pause, x, y)) {
        return pause === null ? { ...state, pause: { pointerId } } : state;
      }
      if (inRect(nitroRect(area), x, y)) {
        return state.nitro ? state : { ...state, nitro: { pointerId } };
      }
      if (inRect(brakeRect(area), x, y)) {
        return brake === null ? { ...state, brake: { pointerId } } : state;
      }
      if (joystick !== null || !onJoystickHalf(x, area)) return state;
      const centre = joystickCentre(x, y, area);
      return {
        ...state,
        joystick: { pointerId, centreX: centre.x, centreY: centre.y, fingerX: x, fingerY: y },
      };
    }
    case 'move':
      // The joystick's finger steers wherever it goes, also over the other half or the brake.
      if (joystick === null || joystick.pointerId !== pointerId) return state;
      return { ...state, joystick: { ...joystick, fingerX: x, fingerY: y } };
    case 'up':
    case 'cancel': {
      let next = state;
      if (joystick?.pointerId === pointerId) next = { ...next, joystick: null };
      if (brake?.pointerId === pointerId) next = { ...next, brake: null };
      if (pause?.pointerId === pointerId) next = { ...next, pause: null };
      if (state.nitro?.pointerId === pointerId) next = { ...next, nitro: null };
      return next;
    }
  }
}

/** Whether the event is the lift, on the pause button, of the finger that landed on it. */
export function pausesOn(state: TouchState, event: TouchEventLike, area: TouchArea): boolean {
  const { phase, pointerId, x, y } = event;
  return (
    phase === 'up' &&
    state.pause?.pointerId === pointerId &&
    area.pause != null &&
    inRect(area.pause, x, y)
  );
}

/**
 * The state after a new layout (research R4): a turned screen drops the joystick, as a cancelled
 * touch; any other change keeps it and clamps its centre into the new area. The brake stays.
 */
export function relayoutTouch(state: TouchState, area: TouchArea, turned: boolean): TouchState {
  const { joystick } = state;
  if (joystick === null) return state;
  if (turned) return { ...state, joystick: null };
  const centre = joystickCentre(joystick.centreX, joystick.centreY, area);
  if (centre.x === joystick.centreX && centre.y === joystick.centreY) return state;
  return { ...state, joystick: { ...joystick, centreX: centre.x, centreY: centre.y } };
}

/** The joystick's steering now, or null without a joystick. */
export function joystickSteer(joystick: Joystick | null): number | null {
  return joystick === null ? null : steerFor(joystick.fingerX - joystick.centreX);
}

/** The knob's centre: on the ring's horizontal line, the finger's distance up to the radius. */
export function knobAt(joystick: Joystick): { x: number; y: number } {
  return {
    x: joystick.centreX + knobOffset(joystick.fingerX - joystick.centreX),
    y: joystick.centreY,
  };
}

export function touchCommand(state: TouchState): TouchCommand {
  const held = state.joystick !== null || state.brake !== null || (state.nitro ?? null) !== null;
  return {
    steer: joystickSteer(state.joystick),
    brake: state.brake !== null,
    ...(held && { held: true }),
  };
}

/**
 * One tick's command from the keys and the fingers (FR-001): the brake while either brakes, the
 * joystick's steering while one is held, else the keys'.
 */
export function mergeCommands(keys: InputCommand, touch: TouchCommand): InputCommand {
  const nitro = keys.nitro === true || touch.nitro === true;
  const held = keys.held === true || touch.held === true;
  return {
    steer: touch.steer ?? keys.steer,
    brake: keys.brake || touch.brake,
    ...(nitro && { nitro: true }),
    ...(held && { held: true }),
  };
}

export interface TouchHooks {
  /** Called once, on the page's first finger touch (FR-001). */
  onFirstTouch(): void;
  /** Whether the race is on top and answers fingers now. */
  active(): boolean;
  /** The current area; the caller lays it out again on resize. */
  area(): TouchArea;
  /** The pause button was tapped (spec 017 FR-002). */
  onPause(): void;
}

export interface Touch {
  /** The command for one tick from the fingers. */
  command(): TouchCommand;
  state(): TouchState;
  /** Lays the fingers out again for a new area (research R4). */
  relayout(turned: boolean): void;
  /** Lifts every finger (blur, a hidden page, a pause): what it still does counts for nothing. */
  release(): void;
  dispose(): void;
}

const PHASES: Readonly<Record<string, TouchEventLike['phase']>> = {
  pointerdown: 'down',
  pointermove: 'move',
  pointerup: 'up',
  pointercancel: 'cancel',
};

/** The window as far as the adapter uses it. */
export type TouchTarget = Pick<Window, 'addEventListener' | 'removeEventListener'> & {
  readonly document: Pick<Document, 'visibilityState' | 'addEventListener' | 'removeEventListener'>;
};

/** Listens to the fingers on `target` (the page's window) until `dispose()`. */
export function createTouch(target: TouchTarget, hooks: TouchHooks): Touch {
  let state: TouchState = NO_TOUCH;
  let on = false;
  /** A finger landed on the nitro button and no tick has taken the press yet. */
  let nitroPressed = false;

  const onPointer = (event: PointerEvent): void => {
    if (event.pointerType !== 'touch') return;
    const phase = PHASES[event.type];
    if (phase === undefined) return;
    if (!on && phase === 'down') {
      on = true;
      hooks.onFirstTouch();
    }
    // A finger that lands while the race is not on top is not tracked; its lift does nothing.
    if (!hooks.active() && phase === 'down') return;
    const finger = { phase, pointerId: event.pointerId, x: event.clientX, y: event.clientY };
    const pauses = pausesOn(state, finger, hooks.area());
    const before = state;
    state = reduceTouch(state, finger, hooks.area());
    if (!before.nitro && state.nitro) nitroPressed = true;
    if (pauses) hooks.onPause();
  };
  const release = (): void => {
    state = NO_TOUCH;
    nitroPressed = false;
  };
  const onVisibilityChange = (): void => {
    if (target.document.visibilityState === 'hidden') release();
  };

  const types = Object.keys(PHASES) as (keyof WindowEventMap)[];
  for (const type of types) target.addEventListener(type, onPointer as EventListener);
  target.addEventListener('blur', release);
  target.document.addEventListener('visibilitychange', onVisibilityChange);

  return {
    command() {
      const command = touchCommand(state);
      const nitro = nitroPressed;
      nitroPressed = false;
      return nitro ? { ...command, nitro } : command;
    },
    state: () => state,
    relayout(turned) {
      state = relayoutTouch(state, hooks.area(), turned);
    },
    release,
    dispose() {
      for (const type of types) target.removeEventListener(type, onPointer as EventListener);
      target.removeEventListener('blur', release);
      target.document.removeEventListener('visibilitychange', onVisibilityChange);
      release();
    },
  };
}
