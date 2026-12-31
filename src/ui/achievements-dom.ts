/**
 * The list of achievements (spec 021 FR-007): the heading, the count and a row for each, created
 * once and placed by `achievements-layout.ts`; its Back is the menu's (`menu-dom.ts`). The browser
 * scrolls the rows by finger and wheel where they need it, and `scroll` does for the arrow keys.
 */
import { ACHIEVEMENTS, type AchievementId } from '../core/achievements';
import type { AchievementsLayout } from './achievements-layout';
import type { Rect } from './menu-layout';
import { ACHIEVEMENT_TEXT, TEXT, type Language } from './text';
import { createTrophyMark } from './trophy';

export interface AchievementsView {
  readonly heading: string;
  readonly count: string;
  readonly earned: number;
  readonly namePx: number;
  readonly conditionPx: number;
  readonly rect: Rect;
  readonly scrollTop: number;
  readonly scrollMax: number;
  readonly rows: readonly {
    readonly id: AchievementId;
    readonly earned: boolean;
    readonly name: string;
    readonly condition: string;
    readonly rect: Rect;
  }[];
}

export interface AchievementsDom {
  /** Shows the list from its top, with what is earned now in `language`. */
  open(earned: readonly AchievementId[], language: Language): void;
  close(): void;
  layout(layout: AchievementsLayout): void;
  /** Scrolls the rows by `px`, down when positive. */
  scroll(px: number): void;
  /** As drawn, or null when hidden. */
  view(): AchievementsView | null;
}

function rectOf(node: Element): Rect {
  const { x, y, width, height } = node.getBoundingClientRect();
  return { x, y, width, height };
}

export function createAchievementsDom(root: HTMLElement): AchievementsDom {
  const add = (parent: HTMLElement, className: string, tag = 'div'): HTMLElement => {
    const node = document.createElement(tag);
    node.className = className;
    parent.append(node);
    return node;
  };
  const element = add(root, 'achievements');
  element.hidden = true;
  const head = add(element, 'achievements-head');
  const heading = add(head, 'achievements-heading', 'span');
  const count = add(head, 'achievements-count', 'span');
  const list = add(element, 'achievements-list');
  const rows = ACHIEVEMENTS.map((id) => {
    const row = add(list, 'achievement');
    row.append(createTrophyMark('trophy-mark'), createTrophyMark('trophy-missing', true));
    const texts = add(row, 'achievement-texts');
    return {
      id,
      row,
      name: add(texts, 'achievement-name'),
      condition: add(texts, 'achievement-condition'),
    };
  });
  let earnedCount = 0;
  let sizes = { namePx: 0, conditionPx: 0 };

  return {
    open(earned, language) {
      const text = TEXT[language];
      earnedCount = earned.length;
      heading.textContent = text.achievements;
      count.textContent = text.achievementsCount
        .replace('{n}', String(earned.length))
        .replace('{total}', String(ACHIEVEMENTS.length));
      for (const { id, row, name, condition } of rows) {
        row.classList.toggle('is-earned', earned.includes(id));
        name.textContent = ACHIEVEMENT_TEXT[language][id].name;
        condition.textContent = ACHIEVEMENT_TEXT[language][id].condition;
      }
      element.hidden = false;
      list.scrollTop = 0;
    },
    close() {
      element.hidden = true;
    },
    layout(layout) {
      const { columns, rowPx, namePx, conditionPx } = layout;
      sizes = { namePx, conditionPx };
      for (const [node, rect] of [
        [head, layout.heading],
        [list, layout.list],
      ] as const) {
        node.style.left = `${rect.x}px`;
        node.style.top = `${rect.y}px`;
        node.style.width = `${rect.width}px`;
        node.style.height = `${rect.height}px`;
      }
      head.style.fontSize = `${layout.headingPx}px`;
      list.style.gridTemplateColumns = `repeat(${columns}, minmax(0, 1fr))`;
      // At least as high as laid out (each row's least height), and higher where a text takes a second
      // line: `max-content`, since an `auto` row never grows past its least in a list that scrolls.
      const lines = Math.ceil(rows.length / columns);
      list.style.gridTemplateRows = `repeat(${lines}, max-content)`;
      list.style.setProperty('--row-px', `${rowPx}px`);
      list.classList.toggle('is-snug', layout.snug);
      list.style.setProperty('--name-px', `${namePx}px`);
      list.style.setProperty('--condition-px', `${conditionPx}px`);
    },
    scroll(px) {
      list.scrollTop += px;
    },
    view() {
      if (element.hidden) return null;
      return {
        heading: heading.textContent ?? '',
        count: count.textContent ?? '',
        earned: earnedCount,
        ...sizes,
        rect: rectOf(list),
        scrollTop: list.scrollTop,
        scrollMax: Math.max(0, list.scrollHeight - list.clientHeight),
        rows: rows.map(({ id, row, name, condition }) => ({
          id,
          earned: row.classList.contains('is-earned'),
          name: name.textContent ?? '',
          condition: condition.textContent ?? '',
          rect: rectOf(row),
        })),
      };
    },
  };
}
