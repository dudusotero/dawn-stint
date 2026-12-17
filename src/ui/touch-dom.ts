/**
 * The touch controls' DOM adapter (spec 006, research R8): one `#touch` layer with the brake
 * button, the joystick's ring and its knob, created once and afterwards only moved, shown or hidden;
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
  /** Places the brake button. */
  layout(brake: Rect): void;
  setLabel(label: string): void;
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
  const ring = element('touch-ring', layer);
  const knob = element('touch-knob', layer);
  ring.style.width = ring.style.height = `${2 * RING_RADIUS}px`;
  knob.style.width = knob.style.height = `${2 * KNOB_RADIUS}px`;
  ring.hidden = knob.hidden = true;
  // Reads env(safe-area-inset-*) through its padding (research R6).
  const probe = element('touch-safe-probe', root);

  let shown = false;
  let brakeRect: Rect = { x: 0, y: 0, width: 0, height: 0 };
  let last: TouchState | null = null;
  let ringTransform = '';
  let knobTransform = '';

  function update(state: TouchState): void {
    if (state === last) return;
    last = state;
    brake.classList.toggle('is-pressed', state.brake !== null);
    const { joystick } = state;
    ring.hidden = knob.hidden = joystick === null;
    if (joystick === null) return;
    const at = knobAt(joystick);
    const r = `translate(${joystick.centreX - RING_RADIUS}px, ${joystick.centreY - RING_RADIUS}px)`;
    const k = `translate(${at.x - KNOB_RADIUS}px, ${at.y - KNOB_RADIUS}px)`;
    if (r !== ringTransform) ring.style.transform = ringTransform = r;
    if (k !== knobTransform) knob.style.transform = knobTransform = k;
  }

  return {
    show(on) {
      if (on === shown) return;
      shown = on;
      layer.hidden = !on;
    },
    isShown: () => shown,
    layout(rect) {
      brakeRect = rect;
      const style = brake.style;
      style.left = `${rect.x}px`;
      style.top = `${rect.y}px`;
      style.width = `${rect.width}px`;
      style.height = `${rect.height}px`;
    },
    setLabel(label) {
      if (brake.textContent !== label) brake.textContent = label;
    },
    update,
    view() {
      if (!shown) return { brake: null, joystick: null };
      const joystick = last?.joystick ?? null;
      return {
        brake: {
          rect: { ...brakeRect },
          label: brake.textContent ?? '',
          pressed: last?.brake != null,
        },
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
