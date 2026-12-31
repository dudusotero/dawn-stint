/**
 * The standings of an online race (spec 014 FR-006): the heading, a row per player, the viewer's
 * best line and the notice of an achievement in one panel, and the text shown in Rematch's place. Created once and placed
 * at `standingsLayout`; the buttons are the menu's (`menu-dom.ts`). It holds no rule: `main.ts`
 * gives it the texts from `standingsTexts`.
 */
import { createAwardLine } from './award-line';
import type { StandingsRow, StandingsTexts } from './format';
import type { Rect } from './menu-layout';
import type { StandingsForm, StandingsLayout } from './online-layout';

const MAX_ROWS = 8;

export interface StandingsContent extends Omit<StandingsTexts, 'rows'> {
  readonly rows: readonly (StandingsRow & { readonly color: string })[];
  /** What the viewer waits for, or '' while Rematch is offered. */
  readonly message: string;
}

export interface StandingsView extends Omit<StandingsContent, 'rows'> {
  readonly rows: readonly (StandingsContent['rows'][number] & {
    readonly rect: Rect;
    /** The overtakes and the reason under the name (spec 047 research R9). */
    readonly twoLine: boolean;
    /** A cell's text is wider than its box. */
    readonly cut: boolean;
  })[];
  readonly rect: Rect;
  readonly textPx: number;
  readonly form: StandingsForm;
  /** The waiting line as drawn, or null when none shows (spec 051 FR-008). */
  readonly messageRect: Rect | null;
}

export interface StandingsDom {
  show(on: boolean): void;
  layout(layout: StandingsLayout): void;
  set(content: StandingsContent): void;
  /** The achievement's notice: its name, or '' for none. */
  setAward(text: string): void;
  /** The notice as drawn, or null. */
  awardRect(): Rect | null;
  /** As drawn, or null when hidden. */
  view(): StandingsView | null;
}

function add(parent: HTMLElement, className: string): HTMLElement {
  const node = document.createElement('div');
  node.className = className;
  parent.append(node);
  return node;
}

function place(node: HTMLElement, rect: Rect): void {
  node.style.left = `${rect.x}px`;
  node.style.top = `${rect.y}px`;
  node.style.width = `${rect.width}px`;
  node.style.height = `${rect.height}px`;
}

function rectOf(node: HTMLElement): Rect {
  const { x, y, width, height } = node.getBoundingClientRect();
  return { x, y, width, height };
}

export function createStandingsDom(root: HTMLElement): StandingsDom {
  const element = add(root, 'standings');
  element.hidden = true;
  const box = add(element, 'result-box');
  const heading = add(box, 'result-heading');
  const rows = Array.from({ length: MAX_ROWS }, () => {
    const row = add(box, 'standings-row');
    row.hidden = true;
    const cells = ['place', 'name', 'days', 'distance', 'overtakes', 'reason'].map((name) =>
      add(row, `standings-${name}`),
    );
    return { row, cells };
  });
  const bestLine = add(box, 'standings-best');
  const best = document.createElement('span');
  const newBest = document.createElement('span');
  newBest.className = 'result-new-best';
  bestLine.append(best, newBest);
  const award = createAwardLine();
  box.append(award.element);
  const message = add(root, 'standings-message');
  message.hidden = true;
  let content: StandingsContent | null = null;
  let textPx = 0;
  let form: StandingsForm = 'below';

  return {
    show(on) {
      element.hidden = !on;
      award.reset();
      message.hidden = !on || !content?.message;
    },
    layout(layout) {
      textPx = layout.textPx;
      form = layout.form;
      for (const { row } of rows) row.classList.toggle('is-two-line', form === 'two-line');
      place(element, layout.panel);
      place(message, layout.message);
      for (const node of [element, message]) node.style.fontSize = `${textPx}px`;
    },
    set(next) {
      content = next;
      heading.textContent = next.heading;
      rows.forEach(({ row, cells }, i) => {
        const data = next.rows[i];
        row.hidden = data === undefined;
        if (!data) return;
        row.classList.toggle('is-own', data.own);
        const texts = [
          `${data.place}.`,
          data.nickname,
          data.days,
          data.distance,
          data.overtakes,
          data.reason,
        ];
        cells.forEach((cell, c) => (cell.textContent = texts[c] ?? ''));
        cells[5]?.classList.toggle('is-winner', data.mark === 'winner');
        if (cells[1]) cells[1].style.color = data.color;
      });
      best.textContent = next.best;
      newBest.textContent = next.newBest;
      message.textContent = next.message;
      message.hidden = element.hidden || next.message === '';
    },
    setAward: award.set,
    awardRect: award.rect,
    view() {
      if (element.hidden || content === null) return null;
      return {
        ...content,
        rows: content.rows.map((row, i) => ({
          ...row,
          rect: rectOf(rows[i]?.row ?? element),
          twoLine: form === 'two-line',
          cut: (rows[i]?.cells ?? []).some((cell) => cell.scrollWidth > cell.clientWidth + 0.5),
        })),
        rect: rectOf(box),
        textPx,
        form,
        messageRect: message.hidden ? null : rectOf(message),
      };
    },
  };
}
