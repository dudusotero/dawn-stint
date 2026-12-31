/**
 * The tip's DOM adapter (spec 049 FR-003, research R12): one element made once, with the controls as
 * the player has them (keycaps, or the touch control drawn in its own look: the joystick's ring and
 * knob, the Brake and Nitro buttons, the speech bubble button), the text and, once the tip is done,
 * a check in the controls' place. Placed by `start-layout.ts` at exactly its box's sizes; written
 * only when what it shows changes. It takes no pointer, so it never takes input.
 */
import type { Rect } from './menu-layout';
import { BUBBLE, SVG } from './quick-dom';
import type { TipContent, TipForm, TipId, TipShapeForm } from './tips';
import { KEY_LABEL_SHARE, keyWidth, TIP_LINE } from './tips';

export interface TipDraw {
  readonly id: TipId;
  readonly form: TipForm;
  readonly content: TipContent;
  /** The touch buttons' labels as drawn on screen ("Brake", "Nitro"). */
  readonly buttonLabel: string;
  readonly check: boolean;
  readonly rect: Rect;
  readonly px: number;
  readonly capPx: number;
  readonly shape: TipShapeForm;
  readonly textWidth: number;
  readonly reduced: boolean;
}

export interface TipDomView {
  readonly id: TipId;
  readonly form: TipForm;
  readonly text: string;
  readonly keys: readonly string[];
  readonly control: TipContent['control'];
  readonly side: TipContent['side'];
  readonly rect: Rect;
  readonly px: number;
  readonly capPx: number;
  readonly check: boolean;
}

export interface TipsDom {
  /** Shows the tip, or hides it with null. */
  set(draw: TipDraw | null): void;
  view(): TipDomView | null;
}

/** The controls' content as one key, so they are built again only when it changes. */
const controlsKey = (d: TipDraw): string =>
  `${d.form}|${d.content.keys.join(',')}|${d.content.control}|${d.content.side}|${d.capPx}|${d.buttonLabel}|${d.check}`;

function buildControls(parent: HTMLElement, d: TipDraw): void {
  parent.replaceChildren();
  const cap = d.capPx;
  if (d.check) {
    const check = document.createElement('span');
    check.className = 'tip-check';
    check.textContent = '✓';
    check.style.height = `${cap}px`;
    check.style.fontSize = `${Math.round(cap * 0.9)}px`;
    parent.append(check);
    return;
  }
  if (d.content.control === null) {
    for (const label of d.content.keys) {
      const key = document.createElement('kbd');
      key.className = 'tip-key';
      key.textContent = label;
      key.style.width = `${keyWidth(label, cap)}px`;
      key.style.height = `${cap}px`;
      key.style.fontSize = `${Math.round(cap * KEY_LABEL_SHARE)}px`;
      parent.append(key);
    }
    return;
  }
  const drawing = document.createElement('span');
  drawing.style.width = drawing.style.height = `${cap}px`;
  switch (d.content.control) {
    case 'joystick': {
      drawing.className = 'tip-ring';
      const knob = document.createElement('span');
      knob.className = 'tip-knob';
      drawing.append(knob);
      break;
    }
    case 'brake':
    case 'nitro':
      drawing.className = `tip-button touch-${d.content.control}`;
      drawing.textContent = d.buttonLabel;
      drawing.style.fontSize = `${Math.max(8, Math.round(cap * 0.3))}px`;
      break;
    case 'quick': {
      drawing.className = 'tip-bubble';
      const bubble = document.createElementNS(SVG, 'svg');
      bubble.setAttribute('viewBox', '0 0 24 24');
      bubble.setAttribute('aria-hidden', 'true');
      const path = document.createElementNS(SVG, 'path');
      path.setAttribute('d', BUBBLE);
      path.setAttribute('fill', 'currentColor');
      path.setAttribute('fill-rule', 'evenodd');
      bubble.append(path);
      drawing.append(bubble);
      break;
    }
  }
  parent.append(drawing);
}

export function createTipsDom(root: HTMLElement): TipsDom {
  const element = document.createElement('div');
  element.id = 'tip';
  element.className = 'tip';
  const controls = document.createElement('span');
  controls.className = 'tip-controls';
  const text = document.createElement('span');
  text.className = 'tip-text';
  element.append(controls, text);
  element.hidden = true;
  root.append(element);
  let last: TipDraw | null = null;
  let builtKey = '';
  let placeKey = '';

  return {
    set(draw) {
      last = draw;
      element.hidden = draw === null;
      if (draw === null) return;
      if (text.textContent !== draw.content.text) text.textContent = draw.content.text;
      const key = controlsKey(draw);
      if (key !== builtKey) {
        buildControls(controls, draw);
        builtKey = key;
      }
      const { rect, px, shape, textWidth } = draw;
      const place = `${rect.x},${rect.y},${rect.width},${rect.height},${px},${shape},${textWidth},${draw.reduced}`;
      if (place === placeKey) return;
      placeKey = place;
      const style = element.style;
      style.left = `${rect.x}px`;
      style.top = `${rect.y}px`;
      style.width = `${rect.width}px`;
      style.height = `${rect.height}px`;
      style.fontSize = `${px}px`;
      element.classList.toggle('is-stacked', shape === 'stacked');
      element.classList.toggle('is-reduced', draw.reduced);
      text.style.width = `${textWidth}px`;
      text.style.lineHeight = String(TIP_LINE);
    },
    view() {
      if (last === null) return null;
      return {
        id: last.id,
        form: last.form,
        text: last.content.text,
        keys: last.form === 'keys' ? last.content.keys : [],
        control: last.form === 'touch' ? last.content.control : null,
        side: last.form === 'touch' ? last.content.side : null,
        rect: last.rect,
        px: last.px,
        capPx: last.capPx,
        check: last.check,
      };
    },
  };
}
