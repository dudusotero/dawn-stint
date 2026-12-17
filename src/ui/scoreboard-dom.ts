/**
 * The scoreboard's DOM adapter (research R11): one element with the label (`font.text`) over the
 * count of overtakes (`font.display`), shown only while the race is on top and placed by the pure
 * `scoreboardLayout` under the car's sweep or in a bottom corner. It holds no rule: the count comes
 * from the race state, written in the frame after it changes.
 */
import { scoreboardLayout, type Box, type ScoreboardLayout } from './scoreboard-layout';
import { TEXT, type Language } from './text';

export interface ScoreboardView {
  readonly rect: { left: number; top: number; right: number; bottom: number };
  readonly label: string;
  readonly text: string;
  readonly numberPx: number;
  readonly labelPx: number;
  readonly place: ScoreboardLayout['place'] | null;
}

export interface ScoreboardDom {
  show(on: boolean): void;
  isShown(): boolean;
  setLanguage(language: Language): void;
  /** Writes the count; lays the board out again when its number of digits changes. */
  setCount(count: number): void;
  /** Places the board for the viewport and the car's sweep, clear of `avoid` if given (CSS px). */
  layout(width: number, height: number, sweep: Box, avoid?: Box): void;
  view(): ScoreboardView;
}

export function createScoreboard(root: HTMLElement): ScoreboardDom {
  const element = document.createElement('div');
  element.id = 'scoreboard';
  const label = document.createElement('span');
  label.className = 'scoreboard-label';
  const number = document.createElement('span');
  number.className = 'scoreboard-number';
  number.textContent = '0';
  element.append(label, number);
  element.style.visibility = 'hidden';
  root.append(element);

  let shown = false;
  let placed: ScoreboardLayout | undefined;
  let last: { width: number; height: number; sweep: Box; avoid?: Box } | undefined;

  function sizes(numberPx: number, labelPx: number): void {
    number.style.fontSize = `${numberPx}px`;
    label.style.fontSize = `${labelPx}px`;
  }

  function layout(width: number, height: number, sweep: Box, avoid?: Box): void {
    last = { width, height, sweep, avoid };
    const measure = (numberPx: number, labelPx: number) => {
      sizes(numberPx, labelPx);
      return { width: element.offsetWidth, height: element.offsetHeight };
    };
    placed = scoreboardLayout({ width, height }, sweep, measure, avoid);
    sizes(placed.numberPx, placed.labelPx);
    element.style.left = `${placed.left}px`;
    element.style.top = `${placed.top}px`;
  }

  return {
    show(on) {
      shown = on;
      element.style.visibility = on ? 'visible' : 'hidden';
    },
    isShown: () => shown,
    setLanguage(language) {
      label.textContent = TEXT[language].overtakes;
      if (last) layout(last.width, last.height, last.sweep, last.avoid);
    },
    setCount(count) {
      const text = String(count);
      if (number.textContent === text) return;
      const relayout = number.textContent?.length !== text.length;
      number.textContent = text;
      if (relayout && last) layout(last.width, last.height, last.sweep, last.avoid);
    },
    layout,
    view() {
      const r = element.getBoundingClientRect();
      return {
        rect: { left: r.left, top: r.top, right: r.right, bottom: r.bottom },
        label: label.textContent ?? '',
        text: number.textContent ?? '',
        numberPx: placed?.numberPx ?? 0,
        labelPx: placed?.labelPx ?? 0,
        place: placed?.place ?? null,
      };
    },
  };
}
