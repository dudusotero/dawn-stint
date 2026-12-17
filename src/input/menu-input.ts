/**
 * The menu's input adapter (research R1, plan.md "Adapters"): turns the window's key and pointer
 * events into plain `MenuInput` values for the screen machine (`src/ui/screens.ts`). It never
 * listens to `click` nor to the compatibility mouse and touch events for presses, so the `click`
 * a browser sends after a tap reaches nothing. Pointers are hit-tested on the settled layout by
 * the caller's `buttonAt`, not with `event.target`. Nothing touches the DOM at import.
 */
import type { ButtonId, MenuInput } from '../ui/screens';

/** The fields of a DOM event that `translate` reads; a real `KeyboardEvent` or `PointerEvent` fits. */
export interface MenuEventLike {
  readonly type: string;
  readonly code?: string;
  readonly repeat?: boolean;
  readonly pointerId?: number;
  readonly pointerType?: string;
  /** The mouse button of a `pointerdown` or `pointerup`: 0 is the primary one. */
  readonly button?: number;
  readonly clientX?: number;
  readonly clientY?: number;
}

/** Which button is at a point in CSS px of the viewport, on the screen on top. */
export type ButtonAt = (x: number, y: number) => ButtonId | null;

const NOWHERE: ButtonAt = () => null;

const POINTER_PHASES: Readonly<Record<string, 'down' | 'move' | 'up' | 'cancel'>> = {
  pointerdown: 'down',
  pointermove: 'move',
  pointerup: 'up',
  pointercancel: 'cancel',
};

/** Keys whose browser default (focus moves, scrolling, activating) the menu takes. */
const MENU_KEYS: ReadonlySet<string> = new Set([
  'Tab',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Space',
  'Enter',
  'NumpadEnter',
]);
const MODIFIER = /^(Shift|Control|Alt|Meta|OS)(Left|Right)?$/;
const COMMAND = /^(Meta|OS)(Left|Right)?$/;

function pointerType(type: string | undefined): 'mouse' | 'touch' | 'pen' {
  return type === 'touch' || type === 'pen' ? type : 'mouse';
}

/**
 * The menu input of one event, or `null` for an event the menu does not use: `click` and every
 * other type, and a `pointerdown` or `pointerup` of a button other than the primary one (a right
 * click must not press Start).
 */
export function translate(event: MenuEventLike, buttonAt: ButtonAt = NOWHERE): MenuInput | null {
  if (event.type === 'keydown' || event.type === 'keyup') {
    return {
      kind: 'key',
      phase: event.type === 'keydown' ? 'down' : 'up',
      code: event.code ?? '',
      repeat: event.repeat === true,
    };
  }
  const phase = POINTER_PHASES[event.type];
  if (phase === undefined) return null;
  if ((phase === 'down' || phase === 'up') && (event.button ?? 0) !== 0) return null;
  return {
    kind: 'pointer',
    phase,
    pointerId: event.pointerId ?? 0,
    pointerType: pointerType(event.pointerType),
    button: phase === 'cancel' ? null : buttonAt(event.clientX ?? 0, event.clientY ?? 0),
  };
}

export interface MenuInputHooks {
  /** Receives every input, in the order the events arrived. */
  onInput(input: MenuInput): void;
  /** Hit-tests a pointer on the current layout of the screen on top. */
  buttonAt: ButtonAt;
  /** Whether a menu screen (first, title, options) is on top, so the menu keys' defaults are taken. */
  menuOnTop(): boolean;
  /**
   * Called synchronously inside the activating listeners (`keydown` except Esc and a lone
   * modifier, `pointerup`, `touchend`), where a browser lets audio start (research R1, rule 4).
   */
  onActivate(): void;
}

/** The window as far as the adapter uses it. */
export type MenuInputTarget = Pick<Window, 'addEventListener' | 'removeEventListener'> & {
  readonly document: Pick<Document, 'visibilityState' | 'addEventListener' | 'removeEventListener'>;
};

export interface MenuInputAdapter {
  /** Removes every listener. */
  dispose(): void;
}

/** Listens on `target` (the page's window) until `dispose()`. */
export function createMenuInput(target: MenuInputTarget, hooks: MenuInputHooks): MenuInputAdapter {
  /** Key codes down now, so their keyups can be sent when the browser loses them. */
  const held = new Set<string>();

  const release = (codes: Iterable<string>): void => {
    for (const code of [...codes]) {
      held.delete(code);
      hooks.onInput({ kind: 'key', phase: 'up', code, repeat: false });
    }
  };
  const releaseAll = (): void => release(held);

  const onKeyDown = (event: KeyboardEvent): void => {
    if (MENU_KEYS.has(event.code) && hooks.menuOnTop()) event.preventDefault();
    if (event.code !== 'Escape' && !MODIFIER.test(event.code)) hooks.onActivate();
    held.add(event.code);
    const input = translate(event);
    if (input !== null) hooks.onInput(input);
  };
  const onKeyUp = (event: KeyboardEvent): void => {
    if (MENU_KEYS.has(event.code) && hooks.menuOnTop()) event.preventDefault();
    held.delete(event.code);
    const input = translate(event);
    if (input !== null) hooks.onInput(input);
    // macOS sends no keyup for a key released while Command is down: release them with Command.
    if (COMMAND.test(event.code)) release([...held].filter((code) => !MODIFIER.test(code)));
  };
  const onPointer = (event: PointerEvent): void => {
    if (event.type === 'pointerup') hooks.onActivate();
    const input = translate(event, hooks.buttonAt);
    if (input !== null) hooks.onInput(input);
  };
  const onTouchEnd = (): void => {
    hooks.onActivate();
  };
  const onVisibilityChange = (): void => {
    if (target.document.visibilityState === 'hidden') releaseAll();
  };

  const pointerTypes = Object.keys(POINTER_PHASES) as (keyof WindowEventMap)[];
  target.addEventListener('keydown', onKeyDown);
  target.addEventListener('keyup', onKeyUp);
  for (const type of pointerTypes) target.addEventListener(type, onPointer as EventListener);
  target.addEventListener('touchend', onTouchEnd, { passive: true });
  target.addEventListener('blur', releaseAll);
  target.document.addEventListener('visibilitychange', onVisibilityChange);

  return {
    dispose(): void {
      target.removeEventListener('keydown', onKeyDown);
      target.removeEventListener('keyup', onKeyUp);
      for (const type of pointerTypes) target.removeEventListener(type, onPointer as EventListener);
      target.removeEventListener('touchend', onTouchEnd);
      target.removeEventListener('blur', releaseAll);
      target.document.removeEventListener('visibilitychange', onVisibilityChange);
      held.clear();
    },
  };
}
