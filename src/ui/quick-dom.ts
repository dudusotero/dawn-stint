/**
 * The quick messages' buttons (spec 015 FR-007; research R10 to R12): the choice of eight, shared by
 * the lobby and the race, and over a race the button with a speech bubble that opens it. The race's
 * are created once at load, above the rows, labels and markers, and only placed, shown or hidden
 * afterwards. It holds no rule: `main.ts` gives it the places and hears which message was picked.
 */
import { QUICK_COUNT, type QuickId } from '../net/quick';
import type { Rect } from './menu-layout';
import type { QuickChoiceLayout } from './online-layout';
import { QUICK_TEXT, TEXT, type Language } from './text';

/** The open choice as drawn (contracts/debug-api.md). */
export interface QuickChoiceView {
  readonly rect: Rect;
  readonly items: readonly { readonly id: number; readonly text: string; readonly rect: Rect }[];
}

/**
 * Calls `act` for a press that starts and ends on `node`. Not by `click`: while one finger holds the
 * joystick, a phone's browser gives no `click` for another's tap (research R11). A `click` counts only
 * from the keyboard or a screen reader, where `detail` is 0.
 */
export function onPress(node: HTMLElement, act: () => void): void {
  let pressedBy: number | null = null;
  node.addEventListener('pointerdown', (event) => {
    pressedBy = event.button === 0 ? event.pointerId : null;
  });
  node.addEventListener('pointercancel', () => (pressedBy = null));
  node.addEventListener('pointerup', (event) => {
    if (event.pointerId !== pressedBy) return;
    pressedBy = null;
    // A finger's events stay with the node it landed on, also when it lifts elsewhere.
    const { left, top, right, bottom } = node.getBoundingClientRect();
    const { clientX: x, clientY: y } = event;
    if (x >= left && x < right && y >= top && y < bottom) act();
  });
  node.addEventListener('click', (event) => {
    if (event.detail === 0) act();
  });
}

function rectOf(node: HTMLElement): Rect {
  const { x, y, width, height } = node.getBoundingClientRect();
  return { x, y, width, height };
}

function setPlace(node: HTMLElement, rect: Rect, origin = { x: 0, y: 0 }): void {
  const { style } = node;
  style.left = `${rect.x - origin.x}px`;
  style.top = `${rect.y - origin.y}px`;
  style.width = `${rect.width}px`;
  style.height = `${rect.height}px`;
}

export interface QuickChoice {
  readonly root: HTMLElement;
  readonly buttons: readonly HTMLButtonElement[];
  setLanguage(language: Language): void;
  /** Null while hidden. */
  view(): QuickChoiceView | null;
}

/** The eight messages, each a button with its key's number, hidden at first. */
export function createQuickChoice(parent: HTMLElement, pick: (id: QuickId) => void): QuickChoice {
  const root = document.createElement('div');
  root.className = 'quick-choice';
  root.hidden = true;
  const items = Array.from({ length: QUICK_COUNT }, (_, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'online-button quick-item';
    const number = document.createElement('span');
    number.className = 'quick-number';
    number.textContent = String(i + 1);
    const text = document.createElement('span');
    button.append(number, text);
    onPress(button, () => pick((i + 1) as QuickId));
    root.append(button);
    return { button, text };
  });
  parent.append(root);
  return {
    root,
    buttons: items.map(({ button }) => button),
    setLanguage(language) {
      items.forEach(({ text }, i) => (text.textContent = QUICK_TEXT[language][i] ?? ''));
    },
    view() {
      if (root.hidden) return null;
      return {
        rect: rectOf(root),
        items: items.map(({ button, text }, i) => ({
          id: i + 1,
          text: text.textContent ?? '',
          rect: rectOf(button),
        })),
      };
    },
  };
}

export interface RaceQuickDom {
  setLanguage(language: Language): void;
  /** Shows the button at its place, and the choice at its own while it is open. */
  place(button: Rect, choice: QuickChoiceLayout): void;
  /** Hides the button and closes the choice. */
  hide(): void;
  close(): void;
  view(): { readonly button: Rect | null; readonly choice: QuickChoiceView | null };
}

export const SVG = 'http://www.w3.org/2000/svg';
/** A speech bubble with three dots cut out, on a 24 × 24 grid. */
export const BUBBLE = 'M2 4h20v13H11l-5 5v-5H2zm5 5v3h2.4V9zm3.8 0v3h2.4V9zm3.8 0v3H17V9z';

export function createRaceQuickDom(parent: HTMLElement, pick: (id: QuickId) => void): RaceQuickDom {
  const choice = createQuickChoice(parent, pick);
  choice.root.classList.add('is-over-race');
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'online-button watch-button quick-button';
  button.hidden = true;
  const bubble = document.createElementNS(SVG, 'svg');
  bubble.setAttribute('viewBox', '0 0 24 24');
  bubble.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(SVG, 'path');
  path.setAttribute('d', BUBBLE);
  path.setAttribute('fill', 'currentColor');
  path.setAttribute('fill-rule', 'evenodd');
  bubble.append(path);
  button.append(bubble);
  parent.append(button);

  function setOpen(open: boolean): void {
    choice.root.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
  }
  setOpen(false);
  onPress(button, () => setOpen(choice.root.hidden !== false));
  // `createTouch` listens on the window: a finger landing here never holds the joystick or the brake.
  for (const node of [button, choice.root])
    node.addEventListener('pointerdown', (event) => event.stopPropagation());

  return {
    setLanguage(language) {
      choice.setLanguage(language);
      button.setAttribute('aria-label', TEXT[language].messages);
    },
    place(rect, layout) {
      setPlace(button, rect);
      setPlace(choice.root, layout.panel);
      choice.buttons.forEach((item, i) => {
        const at = layout.items[i];
        if (at) setPlace(item, at, layout.panel);
      });
      button.hidden = false;
    },
    hide() {
      button.hidden = true;
      setOpen(false);
    },
    close: () => setOpen(false),
    view: () => ({ button: button.hidden ? null : rectOf(button), choice: choice.view() }),
  };
}
