/**
 * The menu during an online race as drawn (spec 023; plan D5, D6, D10): one panel created once at
 * load, afterwards only placed, filled and shown; a text or a class is written only when it changed.
 * It holds no rule: `race-menu.ts` decides what is open and highlighted, `online-layout.ts` where it
 * goes, and `main.ts` hears the presses.
 */
import type { Rect } from './menu-layout';
import { type RaceMenuCell, type RaceMenuLayout } from './online-layout';
import { onPress } from './quick-dom';
import { RACE_MENU_BUTTONS, type RaceMenuButton, type RaceMenuState } from './race-menu';

/** What the panel shows, in the player's language. */
export interface RaceMenuTexts {
  readonly heading: string;
  readonly line: string;
  readonly volume: string;
  readonly labels: Readonly<Record<RaceMenuButton, string>>;
  /** The accessible names of − and +, drawn as − and +. */
  readonly volumeDownName: string;
  readonly volumeUpName: string;
}

/** The panel as drawn (contracts/debug-api.md), or null while closed. */
export interface RaceMenuDomView {
  readonly view: 'menu' | 'question';
  readonly rect: Rect;
  readonly heading: { readonly text: string; readonly rect: Rect };
  readonly line: { readonly text: string; readonly rect: Rect };
  readonly buttons: readonly {
    readonly id: RaceMenuButton;
    readonly text: string;
    readonly rect: Rect;
    readonly highlighted: boolean;
  }[];
  readonly volume: { readonly text: string; readonly rect: Rect } | null;
}

export interface RaceMenuDom {
  /** Draws the open menu `state` at `layout` with `texts`. */
  render(state: RaceMenuState, layout: RaceMenuLayout, texts: RaceMenuTexts): void;
  /** Hides the panel while the menu is closed. */
  hide(): void;
  view(): RaceMenuDomView | null;
}

const ALL: readonly RaceMenuButton[] = [
  'continue',
  'volumeDown',
  'volumeUp',
  'mute',
  'language',
  'leave',
  'back',
  'confirm',
];

function rectOf(node: Element): Rect {
  const { x, y, width, height } = node.getBoundingClientRect();
  return { x, y, width, height };
}

function setText(node: HTMLElement, text: string): void {
  if (node.textContent !== text) node.textContent = text;
}

export function createRaceMenuDom(
  parent: HTMLElement,
  pressed: (button: RaceMenuButton) => void,
): RaceMenuDom {
  const root = document.createElement('div');
  root.className = 'race-menu';
  root.setAttribute('role', 'dialog');
  root.hidden = true;
  const head = document.createElement('div');
  head.className = 'race-menu-head';
  const heading = document.createElement('span');
  heading.className = 'race-menu-heading';
  const line = document.createElement('span');
  line.className = 'race-menu-line';
  head.append(heading, line);
  const volume = document.createElement('span');
  volume.className = 'race-menu-value';
  volume.setAttribute('aria-live', 'polite');
  root.append(head, volume);
  const buttons = new Map<RaceMenuButton, HTMLButtonElement>();
  for (const id of ALL) {
    const button = document.createElement('button');
    button.type = 'button';
    button.tabIndex = -1;
    button.className = 'race-menu-button';
    onPress(button, () => pressed(id));
    // A pressed button never takes the focus, so Enter and Space stay the menu's own keys.
    button.addEventListener('mousedown', (event) => event.preventDefault());
    root.append(button);
    buttons.set(id, button);
  }
  // `createTouch` listens on the window: a finger that starts on the panel never steers or brakes.
  root.addEventListener('pointerdown', (event) => event.stopPropagation());
  parent.append(root);

  let placed = '';
  let shown: RaceMenuState['view'] = null;
  let lit: RaceMenuButton | null = null;

  function put(node: HTMLElement, rect: Rect): void {
    const { style } = node;
    style.left = `${rect.x}px`;
    style.top = `${rect.y}px`;
    style.width = `${rect.width}px`;
    style.height = `${rect.height}px`;
  }

  function place(layout: RaceMenuLayout, view: 'menu' | 'question'): void {
    const key = `${JSON.stringify(layout.panel)}${view}`;
    if (key === placed) return;
    placed = key;
    put(root, layout.panel);
    put(head, layout.heading);
    put(volume, layout.cells.volume);
    for (const [id, button] of buttons) {
      const on = RACE_MENU_BUTTONS[view].includes(id);
      button.hidden = !on;
      if (on) put(button, layout.cells[id as RaceMenuCell]);
    }
    volume.hidden = view !== 'menu';
  }

  function hide(): void {
    if (shown !== null) root.hidden = true;
    shown = null;
  }

  return {
    hide,
    render(state, layout, texts) {
      const { view } = state;
      if (view === null) {
        hide();
        return;
      }
      place(layout, view);
      if (shown === null) root.hidden = false;
      shown = view;
      setText(heading, texts.heading);
      setText(line, texts.line);
      setText(volume, texts.volume);
      for (const [id, button] of buttons) setText(button, texts.labels[id]);
      buttons.get('volumeDown')?.setAttribute('aria-label', texts.volumeDownName);
      buttons.get('volumeUp')?.setAttribute('aria-label', texts.volumeUpName);
      if (state.highlighted !== lit) {
        if (lit) buttons.get(lit)?.classList.remove('is-highlighted');
        if (state.highlighted) buttons.get(state.highlighted)?.classList.add('is-highlighted');
        lit = state.highlighted;
      }
    },
    view() {
      if (shown === null) return null;
      return {
        view: shown,
        rect: rectOf(root),
        heading: { text: heading.textContent ?? '', rect: rectOf(heading) },
        line: { text: line.textContent ?? '', rect: rectOf(line) },
        buttons: RACE_MENU_BUTTONS[shown].map((id) => {
          const button = buttons.get(id) as HTMLButtonElement;
          return {
            id,
            text: button.textContent ?? '',
            rect: rectOf(button),
            highlighted: lit === id,
          };
        }),
        volume: shown === 'menu' ? { text: volume.textContent ?? '', rect: rectOf(volume) } : null,
      };
    },
  };
}
