/**
 * The keyboard adapter: turns held keys into the player's input command, one per tick.
 * Keys are read by `event.code` (their place on the keyboard, not their letter), so A, D and S
 * work on any layout that has them where QWERTY does. Nothing touches the DOM at import.
 */
import { STEER_MAX, type InputCommand } from '../core/race';

const LEFT_CODES: readonly string[] = ['ArrowLeft', 'KeyA'];
const RIGHT_CODES: readonly string[] = ['ArrowRight', 'KeyD'];
const BRAKE_CODES: readonly string[] = ['ArrowDown', 'KeyS'];
/** The nitro (spec 033 FR-004): one press, one nitro; its repeats count for nothing. */
const NITRO_CODE = 'Space';
/** The arrows scroll the page by default; the game takes them (and Space while it races). */
const PREVENTED_CODES: readonly string[] = ['ArrowLeft', 'ArrowRight', 'ArrowDown'];

/** A fresh press's steering on its first tick (spec 048 FR-001). */
export const STEER_FIRST = 6;
/** The steering a held key adds on every following tick, up to `STEER_MAX` (spec 048 FR-001). */
export const STEER_STEP = 3;

/**
 * The next tick's steering from the previous one and the sides held: 0 when both or neither
 * side is held; ±`STEER_FIRST` when one side starts (from 0 or from the other side); otherwise
 * `STEER_STEP` further toward ±`STEER_MAX` (6, 9, 12, 15). Positive steers right.
 */
export function nextSteer(previous: number, left: boolean, right: boolean): number {
  if (left === right) return 0;
  const side = right ? 1 : -1;
  if (previous * side <= 0) return side * STEER_FIRST;
  return side * Math.min(STEER_MAX, previous * side + STEER_STEP);
}

export interface Keyboard {
  /** The input command for one tick; call it exactly once per tick. */
  command(): InputCommand;
  /**
   * Drops every key held now, also one still down: it counts again only once it is pressed anew
   * (a resumed race, spec 017 FR-003).
   */
  release(): void;
  /** Removes every listener. */
  dispose(): void;
}

/**
 * Listens to the keys of `target` (the page's window) until `dispose()`. `racing` says whether a
 * press of Space is the nitro's now (a race on screen, no menu over it); elsewhere Space keeps its
 * meaning for the page and its menus.
 */
export function createKeyboard(target: Window, racing: () => boolean = () => true): Keyboard {
  const held = new Set<string>();
  let steer = 0;
  /**
   * The keys pressed anew since the last `release()`; null before the first one. A key still down
   * then keeps sending repeats, which must not bring it back.
   */
  let anew: Set<string> | null = null;
  /** A fresh press of Space not yet handed to a tick (spec 033 FR-002). */
  let nitroPressed = false;

  const isHeld = (codes: readonly string[]): boolean => codes.some((code) => held.has(code));

  /** A text field keeps its keys (the online screen's nickname and code, spec 013). */
  const typing = (event: KeyboardEvent): boolean =>
    event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement;
  const onKeyDown = (event: KeyboardEvent): void => {
    if (typing(event)) return;
    if (PREVENTED_CODES.includes(event.code)) event.preventDefault();
    const nitroKey = event.code === NITRO_CODE && racing();
    if (nitroKey) event.preventDefault();
    if (anew !== null) {
      if (!event.repeat) anew.add(event.code);
      else if (!anew.has(event.code)) return;
    }
    held.add(event.code);
    if (nitroKey && !event.repeat) nitroPressed = true;
  };
  const onKeyUp = (event: KeyboardEvent): void => {
    if (!typing(event) && PREVENTED_CODES.includes(event.code)) event.preventDefault();
    held.delete(event.code);
  };
  const releaseAll = (): void => {
    held.clear();
  };
  const onVisibilityChange = (): void => {
    if (target.document.visibilityState === 'hidden') releaseAll();
  };

  target.addEventListener('keydown', onKeyDown);
  target.addEventListener('keyup', onKeyUp);
  target.addEventListener('blur', releaseAll);
  target.document.addEventListener('visibilitychange', onVisibilityChange);

  return {
    command(): InputCommand {
      steer = nextSteer(steer, isHeld(LEFT_CODES), isHeld(RIGHT_CODES));
      const nitro = nitroPressed;
      nitroPressed = false;
      // A steering, brake or nitro key held counts as driving, also when it gives steer 0 (both
      // arrows held), for an online race's idle count (spec 047 FR-002).
      const holding =
        isHeld(LEFT_CODES) ||
        isHeld(RIGHT_CODES) ||
        isHeld(BRAKE_CODES) ||
        (held.has(NITRO_CODE) && racing());
      return {
        steer,
        brake: isHeld(BRAKE_CODES),
        ...(nitro && { nitro: true }),
        ...(holding && { held: true }),
      };
    },
    release(): void {
      releaseAll();
      steer = 0;
      nitroPressed = false;
      anew = new Set();
    },
    dispose(): void {
      target.removeEventListener('keydown', onKeyDown);
      target.removeEventListener('keyup', onKeyUp);
      target.removeEventListener('blur', releaseAll);
      target.document.removeEventListener('visibilitychange', onVisibilityChange);
      releaseAll();
    },
  };
}
