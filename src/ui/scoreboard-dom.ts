/**
 * The scoreboard's DOM adapter (spec 005 research R11, spec 007 research R4): one element with the
 * day and a bar of the day's progress, the label over the overtakes left (or "Target met" in their
 * place), and the speed with the distance, shown only while the race is on top and placed by the
 * pure `scoreboardLayout` under the car's sweep or in a bottom corner. It holds no rule: its texts
 * come from `scoreboardTexts`, written in the frame after they change, and the board is laid out
 * again only when a text that sets its width changes length.
 */
import type { ScoreboardTexts } from './format';
import { scoreboardLayout, valuePx, type Box, type ScoreboardLayout } from './scoreboard-layout';

export interface ScoreboardView {
  readonly rect: { left: number; top: number; right: number; bottom: number };
  readonly label: string;
  readonly text: string;
  readonly day: string;
  readonly speed: string;
  readonly distance: string;
  readonly progress: number;
  readonly numberPx: number;
  readonly labelPx: number;
  readonly valuePx: number;
  readonly place: ScoreboardLayout['place'] | null;
}

export interface ScoreboardDom {
  show(on: boolean): void;
  isShown(): boolean;
  /** Writes the texts that changed; true when one changed its width and it was laid out again. */
  update(texts: ScoreboardTexts): boolean;
  /** Places the board for the viewport and the car's sweep, clear of `avoid` if given (CSS px). */
  layout(width: number, height: number, sweep: Box, avoid?: Box): void;
  view(): ScoreboardView;
}

function span(parent: HTMLElement, className: string): HTMLSpanElement {
  const element = document.createElement('span');
  element.className = className;
  parent.append(element);
  return element;
}

export function createScoreboard(root: HTMLElement): ScoreboardDom {
  const element = document.createElement('div');
  element.id = 'scoreboard';
  const day = span(element, 'scoreboard-day');
  const bar = span(element, 'scoreboard-bar');
  const fill = span(bar, 'scoreboard-fill');
  const label = span(element, 'scoreboard-label');
  const number = span(element, 'scoreboard-number');
  const values = span(element, 'scoreboard-values');
  const speed = span(values, 'scoreboard-speed');
  span(values, 'scoreboard-dot').textContent = '·';
  const distance = span(values, 'scoreboard-distance');
  element.style.visibility = 'hidden';
  root.append(element);

  let shown = false;
  let placed: ScoreboardLayout | undefined;
  let last: { width: number; height: number; sweep: Box; avoid?: Box } | undefined;
  let progress = -1;

  function sizes(numberPx: number, labelPx: number, valuesPx: number): void {
    number.style.fontSize = `${numberPx}px`;
    label.style.fontSize = `${labelPx}px`;
    element.style.setProperty('--value-px', `${valuesPx}px`);
  }

  function layout(width: number, height: number, sweep: Box, avoid?: Box): void {
    last = { width, height, sweep, avoid };
    const measure = (numberPx: number, labelPx: number) => {
      sizes(numberPx, labelPx, valuePx(labelPx));
      return { width: element.offsetWidth, height: element.offsetHeight };
    };
    placed = scoreboardLayout({ width, height }, sweep, measure, avoid);
    sizes(placed.numberPx, placed.labelPx, placed.valuePx);
    element.style.left = `${placed.left}px`;
    element.style.top = `${placed.top}px`;
  }

  /** Writes `text`; true when its length changed, so the board's width may have. */
  function write(target: HTMLElement, text: string): boolean {
    const before = target.textContent ?? '';
    if (before === text) return false;
    target.textContent = text;
    return before.length !== text.length;
  }

  return {
    show(on) {
      shown = on;
      element.style.visibility = on ? 'visible' : 'hidden';
    },
    isShown: () => shown,
    update(texts) {
      // The speed has a fixed width (style.css), so it never moves the board.
      write(speed, texts.speed);
      let relayout = write(day, texts.day);
      relayout = write(label, texts.label) || relayout;
      relayout = write(number, texts.text) || relayout;
      relayout = write(distance, texts.distance) || relayout;
      label.hidden = texts.label === '';
      element.classList.toggle('is-met', texts.met);
      const share = Math.round(texts.progress * 1000) / 1000;
      if (share !== progress) {
        progress = share;
        fill.style.transform = `scaleX(${share})`;
      }
      if (!relayout || !last) return false;
      layout(last.width, last.height, last.sweep, last.avoid);
      return true;
    },
    layout,
    view() {
      const r = element.getBoundingClientRect();
      return {
        rect: { left: r.left, top: r.top, right: r.right, bottom: r.bottom },
        label: label.textContent ?? '',
        text: number.textContent ?? '',
        day: day.textContent ?? '',
        speed: speed.textContent ?? '',
        distance: distance.textContent ?? '',
        progress: Math.max(0, progress),
        numberPx: placed?.numberPx ?? 0,
        labelPx: placed?.labelPx ?? 0,
        valuePx: placed?.valuePx ?? 0,
        place: placed?.place ?? null,
      };
    },
  };
}
