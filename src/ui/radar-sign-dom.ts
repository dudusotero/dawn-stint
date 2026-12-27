/**
 * The large radar warning in the sky (spec 037 FR-003, plan D7): a round "120" sign whose ring and
 * badge take the state's colour, with "!" over the limit and "✓" within it, and "RADAR" with the
 * metres to the line. One element made at load and only written when its text, state, form or place
 * change; it takes no pointer. A screen reader reads "Radar 120 · {n} m" (spec 036's row), the marks
 * hidden, never announced live. Where it goes is `radar-sign-layout.ts`'s decision.
 */
import type { Rect } from './menu-layout';
import { RADAR_SIGN_FORMS, type RadarSignForm } from './radar-sign-layout';

export type RadarSignState = 'over' | 'within';

export interface RadarSignView {
  readonly state: RadarSignState;
  readonly mark: '!' | '✓';
  readonly text: string;
  readonly metres: number;
  readonly form: RadarSignForm;
  readonly rect: Rect;
}

export interface RadarSignDom {
  /** Shows the warning, or hides it with `state` null. */
  set(
    state: RadarSignState | null,
    metres: number,
    label: string,
    accessible: string,
    form: RadarSignForm,
    rect: Rect,
  ): void;
  view(): RadarSignView | null;
}

const MARKS: Readonly<Record<RadarSignState, '!' | '✓'>> = { over: '!', within: '✓' };

function part(parent: HTMLElement, className: string, text = ''): HTMLElement {
  const element = document.createElement('span');
  element.className = className;
  element.textContent = text;
  element.setAttribute('aria-hidden', 'true');
  parent.append(element);
  return element;
}

export function createRadarSignDom(root: HTMLElement): RadarSignDom {
  const element = document.createElement('div');
  element.className = 'radar-sign';
  element.setAttribute('role', 'img');
  element.hidden = true;
  const disc = part(element, 'radar-sign-disc', '120');
  const badge = part(element, 'radar-sign-badge');
  const side = part(element, 'radar-sign-side');
  const word = part(side, 'radar-sign-word');
  const metresText = part(side, 'radar-sign-metres');
  root.append(element);

  let drawn: { state: RadarSignState; metres: number; form: RadarSignForm; rect: Rect } | null =
    null;
  let shownLabel = '';
  let shownText = '';
  let x = NaN;
  let y = NaN;
  let shownForm: RadarSignForm | null = null;
  let shownState: RadarSignState | null = null;

  return {
    set(state, metres, label, accessible, form, rect) {
      if (state === null) {
        element.hidden = true;
        drawn = null;
        return;
      }
      element.hidden = false;
      if (form !== shownForm) {
        shownForm = form;
        const size = RADAR_SIGN_FORMS[form];
        element.classList.toggle('is-compact', form === 'compact');
        element.style.width = `${size.width}px`;
        element.style.height = `${size.height}px`;
        element.style.setProperty('--disc-px', `${size.disc}px`);
        disc.style.fontSize = `${size.numberPx}px`;
        side.style.fontSize = `${size.textPx}px`;
      }
      if (state !== shownState) {
        shownState = state;
        element.classList.toggle('is-over', state === 'over');
        element.classList.toggle('is-within', state === 'within');
        badge.textContent = MARKS[state];
      }
      if (label !== shownLabel) {
        shownLabel = label;
        word.textContent = label;
      }
      const text = `${metres} m`;
      if (metresText.textContent !== text) metresText.textContent = text;
      if (accessible !== shownText) {
        shownText = accessible;
        element.setAttribute('aria-label', accessible);
      }
      if (rect.x !== x || rect.y !== y) {
        x = rect.x;
        y = rect.y;
        element.style.transform = `translate(${x}px, ${y}px)`;
      }
      if (drawn === null) drawn = { state, metres, form, rect };
      else {
        drawn.state = state;
        drawn.metres = metres;
        drawn.form = form;
        drawn.rect = rect;
      }
    },
    view() {
      if (drawn === null) return null;
      return {
        state: drawn.state,
        mark: MARKS[drawn.state],
        text: shownText,
        metres: drawn.metres,
        form: drawn.form,
        rect: { ...drawn.rect },
      };
    },
  };
}
