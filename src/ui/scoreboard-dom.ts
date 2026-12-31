/**
 * The scoreboard's DOM adapter (spec 005 research R11, spec 007 research R4): one element with the
 * day and a bar of the day's progress, the label over the overtakes left (or "Target met" over the
 * surplus with "for tomorrow" beside it, spec 041), and the speed with the distance, shown only while the race is on top and placed by the
 * pure `scoreboardLayout` under the car's sweep or in a bottom corner. It holds no rule: its texts
 * come from `scoreboardTexts`, written in the frame after they change, and the board is laid out
 * again only when a text that sets its width changes length.
 */
import type { ScoreboardTexts } from './format';
import { CLOSE_PER_NITRO } from '../core/close-passes';
import { MAX_TANKS, type TanksHighlight } from './nitro-tanks';
import { scoreboardLayout, valuePx, type Box, type ScoreboardLayout } from './scoreboard-layout';

export interface ScoreboardView {
  readonly rect: { left: number; top: number; right: number; bottom: number };
  readonly label: string;
  readonly text: string;
  /** The two lines beside the number as drawn, or null (spec 041 FR-003). */
  readonly beside: readonly [string, string] | null;
  /** The sunrise count-down's discount as drawn, or '' (spec 041 FR-004). */
  readonly discount: string;
  readonly countdown: null | {
    readonly shown: true;
    readonly ticksLeft: number;
    readonly from: number;
    readonly to: number;
  };
  readonly day: string;
  readonly speed: string;
  readonly distance: string;
  readonly progress: number;
  readonly numberPx: number;
  readonly labelPx: number;
  readonly valuePx: number;
  readonly place: ScoreboardLayout['place'] | null;
  /** The nitro tanks' accessible text as drawn (spec 035 FR-005): '' while hidden. */
  readonly nitro: string;
  /** The nitro tanks as drawn (spec 035 contract), or null while hidden. */
  readonly tanks: null | {
    readonly count: number;
    readonly inUse: boolean;
    readonly share: number;
    readonly full: boolean;
    readonly tanks: number;
    readonly fills: readonly number[];
    readonly label: string;
    readonly highlight: TanksHighlight;
    readonly blinkOff: boolean;
    readonly rect: { left: number; top: number; right: number; bottom: number };
  };
  /** The close-pass marks as drawn (spec 039 contract), or null while the row is hidden. */
  readonly marks: null | {
    readonly shown: boolean;
    readonly lit: number;
    readonly pop: number;
    readonly emptying: number;
    readonly rect: { left: number; top: number; right: number; bottom: number };
    readonly slot: { left: number; top: number; right: number; bottom: number };
  };
}

export interface ScoreboardDom {
  show(on: boolean): void;
  isShown(): boolean;
  /** Writes the texts that changed; true when one changed its width and it was laid out again. */
  update(texts: ScoreboardTexts): boolean;
  /** Places the board for the viewport and the car's sweep, clear of `avoid` if given (CSS px). */
  layout(width: number, height: number, sweep: Box, avoid?: Box, safe?: Box): void;
  view(): ScoreboardView;
  /** The number's box on screen, where the rolling start's goal shrinks into (spec 049 FR-002). */
  numberRect(): { left: number; top: number; right: number; bottom: number };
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
  // The number's row (spec 041 plan D7): the number and, beside it, "for" / "tomorrow" in two small
  // lines or the sunrise's discount. The row's inline size is contained, so it never widens the board.
  const row = span(element, 'scoreboard-row');
  const number = span(row, 'scoreboard-number');
  const beside = span(row, 'scoreboard-beside');
  beside.hidden = true;
  const besideTop = span(beside, 'scoreboard-beside-line');
  const besideBottom = span(beside, 'scoreboard-beside-line');
  const discount = span(row, 'scoreboard-discount');
  discount.hidden = true;
  const values = span(element, 'scoreboard-values');
  const speed = span(values, 'scoreboard-speed');
  span(values, 'scoreboard-dot').textContent = '·';
  const distance = span(values, 'scoreboard-distance');
  // The nitro tanks (spec 035): made once, a tank per nitro kept or draining, "FULL" beside them;
  // the row's accessible text is the whole state, read on demand (no live region).
  const nitro = span(element, 'scoreboard-nitro');
  nitro.hidden = true;
  nitro.setAttribute('role', 'img');
  const tanks: HTMLSpanElement[] = [];
  const fills: HTMLSpanElement[] = [];
  const fillsDrawn: number[] = [];
  for (let i = 0; i < MAX_TANKS; i++) {
    const tank = span(nitro, 'scoreboard-tank');
    tank.setAttribute('aria-hidden', 'true');
    tank.hidden = i >= MAX_TANKS - 1;
    tanks.push(tank);
    fills.push(span(tank, 'scoreboard-tank-fill'));
    fillsDrawn.push(0);
  }
  // "FULL" and the five close-pass marks share one grid cell (spec 039 plan D6): the one not shown
  // is only invisible, so the slot is always as wide as the wider of the two and the board never jumps.
  const slot = span(nitro, 'scoreboard-slot');
  slot.setAttribute('aria-hidden', 'true');
  const fullLabel = span(slot, 'scoreboard-nitro-full');
  fullLabel.classList.add('is-off');
  const marksRow = span(slot, 'scoreboard-marks');
  const marks: HTMLSpanElement[] = [];
  const marksDrawn = { shown: true, lit: -1, pop: -1, popScale: 1, opacity: 1 };
  for (let i = 0; i < CLOSE_PER_NITRO; i++) marks.push(span(marksRow, 'scoreboard-mark'));
  let tanksDrawn: ScoreboardTexts['tanks'] = null;
  let marksView: ScoreboardTexts['marks'] = null;
  element.style.visibility = 'hidden';
  root.append(element);

  let shown = false;
  let placed: ScoreboardLayout | undefined;
  let last: { width: number; height: number; sweep: Box; avoid?: Box; safe?: Box } | undefined;
  let progress = -1;
  let countdown: ScoreboardTexts['countdown'] = null;

  function sizes(numberPx: number, labelPx: number, valuesPx: number): void {
    number.style.fontSize = `${numberPx}px`;
    label.style.fontSize = `${labelPx}px`;
    element.style.setProperty('--value-px', `${valuesPx}px`);
  }

  function layout(width: number, height: number, sweep: Box, avoid?: Box, safe?: Box): void {
    last = { width, height, sweep, avoid, safe };
    const measure = (numberPx: number, labelPx: number) => {
      sizes(numberPx, labelPx, valuePx(labelPx));
      return { width: element.offsetWidth, height: element.offsetHeight };
    };
    placed = scoreboardLayout({ width, height }, sweep, measure, avoid, safe);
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

  /** The tanks in place (spec 035); true when the row's size may have changed (plan D6). */
  function updateTanks(texts: ScoreboardTexts): boolean {
    const view = texts.tanks;
    tanksDrawn = view;
    let relayout = false;
    if ((view === null) !== nitro.hidden) {
      nitro.hidden = view === null;
      relayout = true;
    }
    if (view === null) return relayout;
    if (nitro.getAttribute('aria-label') !== texts.nitro)
      nitro.setAttribute('aria-label', texts.nitro);
    for (let i = 0; i < MAX_TANKS; i++) {
      const hidden = i >= view.tanks;
      if (tanks[i]!.hidden !== hidden) {
        tanks[i]!.hidden = hidden;
        relayout = true;
      }
      const fill = Math.round((view.fills[i] ?? 0) * 1000) / 1000;
      if (fill !== fillsDrawn[i]) {
        fillsDrawn[i] = fill;
        fills[i]!.style.transform = `scaleY(${fill})`;
      }
    }
    relayout = write(fullLabel, texts.fullWord) || relayout;
    fullLabel.classList.toggle('is-off', texts.nitroFull === '');
    updateMarks(texts.marks);
    // The highlight changes no size: a border always there, and the tanks' visibility.
    nitro.classList.toggle('is-still', view.highlight === 'still');
    nitro.classList.toggle('is-blink-off', view.blinkOff);
    return relayout;
  }

  /** The marks in place (spec 039 FR-003): classes and two style values, written only on change. */
  function updateMarks(view: ScoreboardTexts['marks']): void {
    marksView = view;
    if (view === null) return;
    if (view.shown !== marksDrawn.shown) {
      marksDrawn.shown = view.shown;
      marksRow.classList.toggle('is-off', !view.shown);
    }
    if (view.lit !== marksDrawn.lit) {
      marksDrawn.lit = view.lit;
      for (let i = 0; i < CLOSE_PER_NITRO; i++) marks[i]!.classList.toggle('is-lit', i < view.lit);
    }
    // The pop: a scale up and back over its ticks, from the race's tick (so a pause freezes it).
    const scale =
      view.pop < 0 ? 1 : Math.round((1 + 0.5 * Math.sin(Math.PI * view.popShare)) * 100) / 100;
    if (view.pop !== marksDrawn.pop || scale !== marksDrawn.popScale) {
      if (marksDrawn.pop >= 0) marks[marksDrawn.pop]!.style.transform = '';
      marksDrawn.pop = view.pop;
      marksDrawn.popScale = scale;
      if (view.pop >= 0) marks[view.pop]!.style.transform = `scale(${scale})`;
    }
    const opacity = Math.round((1 - view.emptying) * 100) / 100;
    if (opacity !== marksDrawn.opacity) {
      marksDrawn.opacity = opacity;
      marksRow.style.opacity = opacity === 1 ? '' : String(opacity);
    }
  }

  function marksDrawnView(): ScoreboardView['marks'] {
    const view = marksView;
    if (view === null || nitro.hidden) return null;
    const box = (e: HTMLElement) => {
      const r = e.getBoundingClientRect();
      return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
    };
    return {
      shown: view.shown,
      lit: view.lit,
      pop: view.pop,
      emptying: view.emptying,
      rect: box(marksRow),
      slot: box(slot),
    };
  }

  function tanksView(): ScoreboardView['tanks'] {
    const view = tanksDrawn;
    if (view === null || nitro.hidden) return null;
    const r = nitro.getBoundingClientRect();
    return {
      count: view.count,
      inUse: view.inUse,
      share: view.share,
      full: view.full,
      tanks: view.tanks,
      fills: view.fills.slice(0, view.tanks),
      label: fullLabel.classList.contains('is-off') ? '' : (fullLabel.textContent ?? ''),
      highlight: view.highlight,
      blinkOff: view.blinkOff,
      rect: { left: r.left, top: r.top, right: r.right, bottom: r.bottom },
    };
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
      // Beside the number: no layout, the row is contained (spec 041 plan D7).
      write(besideTop, texts.besideTop);
      write(besideBottom, texts.besideBottom);
      beside.hidden = texts.besideTop === '';
      write(discount, texts.discount);
      discount.hidden = texts.discount === '';
      countdown = texts.countdown;
      relayout = updateTanks(texts) || relayout;
      element.classList.toggle('is-met', texts.met);
      // While watching a met day the number is the words "Target met" (main's view, spec 041
      // FR-003): the row then sizes the board as before instead of being contained.
      const word = texts.met && texts.label === '';
      if (row.classList.contains('is-word') !== word) {
        row.classList.toggle('is-word', word);
        relayout = true;
      }
      const share = Math.round(texts.progress * 1000) / 1000;
      if (share !== progress) {
        progress = share;
        fill.style.transform = `scaleX(${share})`;
      }
      if (!relayout || !last) return false;
      layout(last.width, last.height, last.sweep, last.avoid, last.safe);
      return true;
    },
    layout,
    numberRect() {
      const r = number.getBoundingClientRect();
      return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
    },
    view() {
      const r = element.getBoundingClientRect();
      return {
        rect: { left: r.left, top: r.top, right: r.right, bottom: r.bottom },
        label: label.textContent ?? '',
        text: number.textContent ?? '',
        beside: beside.hidden
          ? null
          : [besideTop.textContent ?? '', besideBottom.textContent ?? ''],
        discount: discount.hidden ? '' : (discount.textContent ?? ''),
        countdown: countdown && { shown: true, ...countdown },
        day: day.textContent ?? '',
        speed: speed.textContent ?? '',
        distance: distance.textContent ?? '',
        progress: Math.max(0, progress),
        numberPx: placed?.numberPx ?? 0,
        labelPx: placed?.labelPx ?? 0,
        valuePx: placed?.valuePx ?? 0,
        place: placed?.place ?? null,
        nitro: nitro.hidden ? '' : (nitro.getAttribute('aria-label') ?? ''),
        tanks: tanksView(),
        marks: marksDrawnView(),
      };
    },
  };
}
