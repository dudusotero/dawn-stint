/**
 * The touch adapter (spec 006, research R1 and R2): turns fingers into the player's input command,
 * one per tick, the same plain value the keyboard gives. The finger bookkeeping is the pure
 * `reduceTouch`: the first finger on the joystick's half holds the joystick until it lifts, a
 * finger on the brake button presses it until it lifts, anything else does nothing. `createTouch`
 * listens to the window's pointer events of fingers only (never a mouse or a pen). Nothing touches
 * the DOM at import.
 */
import type { InputCommand } from '../core/race';
import {
  brakeRect,
  inRect,
  joystickCentre,
  knobOffset,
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
}

export const NO_TOUCH: TouchState = Object.freeze({ joystick: null, brake: null });

export function reduceTouch(state: TouchState, event: TouchEventLike, area: TouchArea): TouchState {
  const { phase, pointerId, x, y } = event;
  const { joystick, brake } = state;
  switch (phase) {
    case 'down': {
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
      return next;
    }
  }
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
  return { steer: joystickSteer(state.joystick), brake: state.brake !== null };
}

/**
 * One tick's command from the keys and the fingers (FR-001): the brake while either brakes, the
 * joystick's steering while one is held, else the keys'.
 */
export function mergeCommands(keys: InputCommand, touch: TouchCommand): InputCommand {
  return { steer: touch.steer ?? keys.steer, brake: keys.brake || touch.brake };
}

export interface TouchHooks {
  /** Called once, on the page's first finger touch (FR-001). */
  onFirstTouch(): void;
  /** Whether the race is on top and answers fingers now. */
  active(): boolean;
  /** The current area; the caller lays it out again on resize. */
  area(): TouchArea;
}

export interface Touch {
  /** The command for one tick from the fingers. */
  command(): TouchCommand;
  state(): TouchState;
  /** Lays the fingers out again for a new area (research R4). */
  relayout(turned: boolean): void;
  /** Lifts every finger (blur, a hidden page, leaving the race). */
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
    state = reduceTouch(
      state,
      { phase, pointerId: event.pointerId, x: event.clientX, y: event.clientY },
      hooks.area(),
    );
  };
  const release = (): void => {
    state = NO_TOUCH;
  };
  const onVisibilityChange = (): void => {
    if (target.document.visibilityState === 'hidden') release();
  };

  const types = Object.keys(PHASES) as (keyof WindowEventMap)[];
  for (const type of types) target.addEventListener(type, onPointer as EventListener);
  target.addEventListener('blur', release);
  target.document.addEventListener('visibilitychange', onVisibilityChange);

  return {
    command: () => touchCommand(state),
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
