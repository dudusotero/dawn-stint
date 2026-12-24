/**
 * The touch controls' DOM adapter (spec 006, research R8): one `#touch` layer with the brake
 * button, the nitro button above it (spec 033), the joystick's ring and its knob, created once and afterwards only moved, shown or hidden;
 * a style is written only when its value changed. It holds no rule: the finger reducer
 * (`src/input/touch.ts`) decides what is held, `touch-layout.ts` where things go. The layer takes no
 * pointer: fingers are read on `window`.
 */
import { joystickSteer, knobAt, type TouchState } from '../input/touch';
import { KNOB_RADIUS, RING_RADIUS, type Rect } from './touch-layout';

export interface Insets {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
}

/** The brake button and the joystick as drawn (contracts/debug-api.md). */
export interface TouchView {
  readonly brake: null | { rect: Rect; label: string; pressed: boolean };
  /** The pause button (spec 017), null where there is none. */
  readonly pause: null | { rect: Rect; label: string };
  /** The Menu button of an online race (spec 023), in the pause button's node; null where there is none. */
  readonly menu: null | { rect: Rect; label: string };
  /** The nitro button (spec 033 FR-004), null where there is none; `empty` while none is kept. */
  readonly nitro: null | { rect: Rect; label: string; pressed: boolean; empty: boolean };
  readonly joystick: null | {
    centre: { x: number; y: number };
    knob: { x: number; y: number };
    ringRadius: number;
    knobRadius: number;
    steer: number;
  };
}

export interface TouchDom {
  /** Shows the layer (the race on top with touch on) or hides it. */
  show(on: boolean): void;
  isShown(): boolean;
  /**
   * Places the brake button, and the pause button or none; `menu` marks that button as the Menu
   * button of an online race (spec 023).
   */
  layout(brake: Rect, pause: Rect | null, menu?: boolean, nitro?: Rect | null): void;
  setLabels(brake: string, pause: string, nitro?: string): void;
  /** Dims the nitro button while no nitro is kept (spec 033). */
  setNitroKept(count: number): void;
  /** Draws the fingers' state; call it on every frame the layer is shown. */
  update(state: TouchState): void;
  view(): TouchView;
  /** The device's safe-area insets in CSS px (0 where the browser reports none). */
  insets(): Insets;
}

function element(className: string, parent: HTMLElement): HTMLDivElement {
  const div = document.createElement('div');
  div.className = className;
  parent.append(div);
  return div;
}

export function createTouchDom(root: HTMLElement): TouchDom {
  const layer = element('', root);
  layer.id = 'touch';
  layer.hidden = true;
  const brake = element('touch-brake', layer);
  const pause = element('touch-pause', layer);
  const nitro = element('touch-nitro', layer);
  nitro.hidden = true;
  pause.setAttribute('role', 'button');
  const ring = element('touch-ring', layer);
  const knob = element('touch-knob', layer);
  ring.style.width = ring.style.height = `${2 * RING_RADIUS}px`;
  knob.style.width = knob.style.height = `${2 * KNOB_RADIUS}px`;
  ring.hidden = knob.hidden = true;
  // Reads env(safe-area-inset-*) through its padding (research R6).
  const probe = element('touch-safe-probe', root);

  let shown = false;
  let brakeRect: Rect = { x: 0, y: 0, width: 0, height: 0 };
  let pauseRect: Rect | null = null;
  let nitroRect: Rect | null = null;
  let nitroEmpty = false;
  let isMenu = false;
  let last: TouchState | null = null;
  let ringTransform = '';
  let knobTransform = '';

  function update(state: TouchState): void {
    if (state === last) return;
    last = state;
    brake.classList.toggle('is-pressed', state.brake !== null);
    pause.classList.toggle('is-pressed', state.pause !== null);
    nitro.classList.toggle('is-pressed', state.nitro != null);
    const { joystick } = state;
    ring.hidden = knob.hidden = joystick === null;
    if (joystick === null) return;
    const at = knobAt(joystick);
    const r = `translate(${joystick.centreX - RING_RADIUS}px, ${joystick.centreY - RING_RADIUS}px)`;
    const k = `translate(${at.x - KNOB_RADIUS}px, ${at.y - KNOB_RADIUS}px)`;
    if (r !== ringTransform) ring.style.transform = ringTransform = r;
    if (k !== knobTransform) knob.style.transform = knobTransform = k;
  }

  function put(node: HTMLElement, rect: Rect): void {
    const { style } = node;
    style.left = `${rect.x}px`;
    style.top = `${rect.y}px`;
    style.width = `${rect.width}px`;
    style.height = `${rect.height}px`;
  }

  return {
    show(on) {
      if (on === shown) return;
      shown = on;
      layer.hidden = !on;
    },
    isShown: () => shown,
    layout(brakeAt, pauseAt, menu = false, nitroAt = null) {
      nitroRect = nitroAt;
      nitro.hidden = nitroAt === null;
      if (nitroAt) put(nitro, nitroAt);
      brakeRect = brakeAt;
      pauseRect = pauseAt;
      isMenu = menu;
      pause.classList.toggle('is-menu', menu);
      put(brake, brakeAt);
      pause.hidden = pauseAt === null;
      if (pauseAt) put(pause, pauseAt);
    },
    setLabels(brakeLabel, pauseLabel, nitroLabel = '') {
      if (brake.textContent !== brakeLabel) brake.textContent = brakeLabel;
      if (nitro.textContent !== nitroLabel) nitro.textContent = nitroLabel;
      pause.setAttribute('aria-label', pauseLabel);
    },
    setNitroKept(count) {
      if (nitroEmpty === (count === 0)) return;
      nitroEmpty = count === 0;
      nitro.classList.toggle('is-empty', nitroEmpty);
    },
    update,
    view() {
      if (!shown) return { brake: null, joystick: null, pause: null, menu: null, nitro: null };
      const button = pauseRect && {
        rect: { ...pauseRect },
        label: pause.getAttribute('aria-label') ?? '',
      };
      const joystick = last?.joystick ?? null;
      return {
        brake: {
          rect: { ...brakeRect },
          label: brake.textContent ?? '',
          pressed: last?.brake != null,
        },
        nitro: nitroRect && {
          rect: { ...nitroRect },
          label: nitro.textContent ?? '',
          pressed: last?.nitro != null,
          empty: nitroEmpty,
        },
        pause: isMenu ? null : button,
        menu: isMenu ? button : null,
        joystick: joystick && {
          centre: { x: joystick.centreX, y: joystick.centreY },
          knob: knobAt(joystick),
          ringRadius: RING_RADIUS,
          knobRadius: KNOB_RADIUS,
          steer: joystickSteer(joystick) ?? 0,
        },
      };
    },
    insets() {
      const style = getComputedStyle(probe);
      const px = (value: string) => Number.parseFloat(value) || 0;
      return {
        top: px(style.paddingTop),
        right: px(style.paddingRight),
        bottom: px(style.paddingBottom),
        left: px(style.paddingLeft),
      };
    },
  };
}
