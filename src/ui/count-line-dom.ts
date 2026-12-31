/**
 * The room's line as drawn (spec 051 FR-001, FR-005): a plain text, or the rematch count with its
 * number in a box laid out for "15" (so its width never changes) and 8 mark slots, one per ready
 * player in their colour, each entering over 200 ms (at once with Reduce effects, `style.css`).
 * Used inside the lobby's line and the standings' panel; it holds no rule.
 */
import { COUNT_MARKS, type CountLine } from './room-line';
import type { Rect } from './menu-layout';

export interface CountLineView {
  readonly text: string;
  readonly count: CountLine | null;
  /** The ready players' colours, in the order of their presses. */
  readonly marks: readonly { readonly number: number; readonly color: string }[];
}

export interface CountLineDom {
  readonly element: HTMLElement;
  set(view: CountLineView, reduced: boolean): void;
  /** The marks shown, with their rects. */
  marks(): { number: number; rect: Rect }[];
}

function span(parent: HTMLElement, className: string): HTMLElement {
  const node = document.createElement('span');
  node.className = className;
  parent.append(node);
  return node;
}

function rectOf(node: HTMLElement): Rect {
  const { x, y, width, height } = node.getBoundingClientRect();
  return { x, y, width, height };
}

export function createCountLine(className: string): CountLineDom {
  const element = document.createElement('span');
  element.className = `rematch-line ${className}`;
  const plain = span(element, 'rematch-plain');
  const count = span(element, 'rematch-count');
  const before = span(count, 'rematch-text');
  const number = span(count, 'rematch-number');
  const after = span(count, 'rematch-text');
  const marksBox = span(count, 'rematch-marks');
  marksBox.setAttribute('aria-hidden', 'true');
  const slots = Array.from({ length: COUNT_MARKS }, () => span(marksBox, 'rematch-mark'));
  let shown: readonly number[] = [];
  /** The colour last written to each mark: its style reads back as rgb(). */
  const colours: (string | undefined)[] = [];

  const setText = (node: HTMLElement, text: string): void => {
    if (node.textContent !== text) node.textContent = text;
  };

  return {
    element,
    set(view, reduced) {
      element.classList.toggle('is-still', reduced);
      const line = view.count;
      plain.hidden = line !== null;
      count.hidden = line === null;
      if (line === null) {
        setText(plain, view.text);
        shown = [];
        for (const slot of slots) slot.classList.remove('is-in');
        return;
      }
      setText(before, line.before);
      setText(number, String(line.seconds));
      setText(after, line.after);
      const numbers = view.marks.map((mark) => mark.number);
      slots.forEach((slot, i) => {
        const mark = view.marks[i];
        const on = mark !== undefined;
        // The style reads back as rgb(), so compare with what was last written, not with it.
        if (on && colours[i] !== mark.color) {
          slot.style.background = mark.color;
          colours[i] = mark.color;
        }
        // A mark that was not there enters; one that stays keeps its place.
        if (on && !slot.classList.contains('is-in')) slot.classList.add('is-in');
        if (!on) slot.classList.remove('is-in');
      });
      shown = numbers;
    },
    marks: () => shown.map((number, i) => ({ number, rect: rectOf(slots[i] ?? element) })),
  };
}
