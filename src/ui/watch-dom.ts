/**
 * What an online race shows beside the scoreboard (spec 014 FR-002 to FR-004): a row per player,
 * the notice of a player's own elimination, and the watching view's label and buttons. Created once
 * at load and only shown, placed and written afterwards. It holds no rule: `main.ts` gives it the
 * texts from `playerRows` and `noticeTexts` and the places from `online-layout.ts`.
 */
import type { NoticeTexts, PlayerRow } from './format';
import type { Rect } from './menu-layout';
import { MIN_ROW_PX, type WatchLayout } from './online-layout';

const MAX_ROWS = 8;

export interface WatchHandlers {
  previous(): void;
  next(): void;
  menu(): void;
}

export type ShownRow = PlayerRow & { readonly color: string };

/** The watching view's bar: the label in the followed player's colour and the buttons' names. */
export interface WatchBar {
  readonly text: string;
  readonly color: string;
  readonly previous: string;
  readonly next: string;
  readonly menu: string;
  readonly layout: WatchLayout;
}

export interface WatchDom {
  /**
   * The rows to show (none hides the panel); `place` gives the panel's box for its width, and is asked
   * again only when a text changed or with `stale`. Returns the box, or null when hidden.
   */
  setRows(rows: readonly ShownRow[], place: (width: number) => Rect, stale: boolean): Rect | null;
  setNotice(
    notice: { readonly texts: NoticeTexts; readonly rect: Rect; readonly tipShown: boolean } | null,
  ): void;
  setBar(bar: WatchBar | null): void;
  /** Hides everything. */
  hide(): void;
  /** Hides the rows while the menu covers them on a portrait screen (spec 023 FR-006). */
  setCovered(covered: boolean): void;
  /** Each row's box as drawn. */
  rowRects(): readonly Rect[];
  /** Where player `number`'s quick message is drawn on their row, or null. */
  saysRect(number: number): Rect | null;
}

function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  parent: HTMLElement,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  parent.append(node);
  return node;
}

/** Writes `text`; true when it changed. */
function write(node: HTMLElement, text: string): boolean {
  if (node.textContent === text) return false;
  node.textContent = text;
  return true;
}

function rectOf(node: HTMLElement): Rect {
  const { x, y, width, height } = node.getBoundingClientRect();
  return { x, y, width, height };
}

function place(node: HTMLElement, rect: Rect): void {
  const { style } = node;
  style.left = `${rect.x}px`;
  style.top = `${rect.y}px`;
  style.width = `${rect.width}px`;
  style.height = `${rect.height}px`;
}

export function createWatchDom(root: HTMLElement, handlers: WatchHandlers): WatchDom {
  const panel = element('div', 'player-rows', root);
  panel.hidden = true;
  panel.style.fontSize = `${MIN_ROW_PX}px`;
  const rows = Array.from({ length: MAX_ROWS }, () => {
    const row = element('div', 'player-row', panel);
    row.hidden = true;
    return {
      row,
      order: element('span', 'player-place', row),
      name: element('span', 'player-name', row),
      text: element('span', 'player-text', row),
      // Last, so that a message moves nothing else of the row (spec 015 FR-006).
      says: element('span', 'player-says', row),
    };
  });
  let panelBox: Rect | null = null;

  const notice = element('div', 'out-notice', root);
  notice.hidden = true;
  const noticeText = element('div', 'result-heading', notice);
  const noticeLine = element('div', 'out-notice-line', notice);
  const noticeDays = element('span', '', noticeLine);
  const noticeDistance = element('span', '', noticeLine);
  const noticeBest = element('div', 'result-new-best', notice);
  // Why the player is out and one tip (spec 050 FR-006), wrapped inside the notice.
  const noticeReason = element('div', 'out-notice-reason', notice);
  const noticeTip = element('div', 'out-notice-tip', notice);

  const label = element('div', 'watch-label', root);
  const button = (press: () => void): HTMLButtonElement => {
    const node = element('button', 'online-button watch-button', root);
    node.type = 'button';
    node.addEventListener('click', press);
    return node;
  };
  const previous = button(handlers.previous);
  const next = button(handlers.next);
  const menu = button(handlers.menu);
  previous.textContent = '‹';
  next.textContent = '›';
  for (const arrow of [previous, next]) arrow.classList.add('watch-arrow');
  const bar = [label, previous, next, menu];
  for (const node of bar) node.hidden = true;
  let covered = false;

  return {
    setRows(items, placeOf, stale) {
      panel.hidden = items.length === 0;
      if (items.length === 0) {
        panelBox = null;
        return null;
      }
      let changed = stale || panelBox === null;
      rows.forEach(({ row, order, name, text, says }, i) => {
        const item = items[i];
        if (row.hidden !== (item === undefined)) {
          row.hidden = item === undefined;
          changed = true;
        }
        if (!item) return;
        changed = write(order, `${item.place}.`) || changed;
        changed = write(name, item.nickname) || changed;
        changed = write(text, item.text) || changed;
        changed = write(says, item.says) || changed;
        // The colour is the number's: it changes only with the row's player.
        if (row.dataset.number !== String(item.number)) {
          row.dataset.number = String(item.number);
          name.style.color = item.color;
        }
        row.classList.toggle('is-own', item.own);
        row.classList.toggle('is-out', !item.racing);
      });
      if (!changed && panelBox !== null) return panelBox;
      panelBox = placeOf(Math.ceil(panel.getBoundingClientRect().width));
      panel.style.left = `${panelBox.x}px`;
      panel.style.top = `${panelBox.y}px`;
      return panelBox;
    },
    setNotice(shown) {
      notice.hidden = shown === null;
      if (shown === null) return;
      write(noticeText, shown.texts.text);
      write(noticeDays, shown.texts.days);
      write(noticeDistance, shown.texts.distance);
      write(noticeBest, shown.texts.newBest);
      write(noticeReason, shown.texts.reason);
      write(noticeTip, shown.tipShown ? shown.texts.tip : '');
      noticeReason.hidden = shown.texts.reason === '';
      noticeTip.hidden = !shown.tipShown || shown.texts.tip === '';
      place(notice, shown.rect);
      // As high as its own text, the laid-out box its ceiling (#211): the wrap estimate is generous.
      notice.style.height = 'auto';
      notice.style.maxHeight = `${shown.rect.height}px`;
    },
    setBar(shown) {
      for (const node of bar) node.hidden = shown === null;
      if (shown === null) return;
      write(label, shown.text);
      label.style.color = shown.color;
      previous.setAttribute('aria-label', shown.previous);
      next.setAttribute('aria-label', shown.next);
      write(menu, shown.menu);
      place(label, shown.layout.label);
      place(previous, shown.layout.previous);
      place(next, shown.layout.next);
      place(menu, shown.layout.menu);
    },
    hide() {
      panelBox = null;
      for (const node of [panel, notice, ...bar]) node.hidden = true;
    },
    setCovered(on) {
      if (covered === on) return;
      covered = on;
      panel.style.visibility = on ? 'hidden' : '';
    },
    rowRects: () =>
      rows
        .filter(({ row }) => !panel.hidden && !covered && !row.hidden)
        .map(({ row }) => rectOf(row)),
    saysRect(number) {
      const says = rows.find(
        ({ row }) =>
          !panel.hidden && !covered && !row.hidden && row.dataset.number === String(number),
      )?.says;
      return says?.textContent ? rectOf(says) : null;
    },
  };
}
