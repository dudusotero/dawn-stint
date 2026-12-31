/**
 * Play together's screen (spec 013 FR-001 to FR-003, FR-005; research R13): one DOM overlay with
 * real inputs and buttons (so the keyboard, screen readers and phones' keyboards work as anywhere),
 * showing the nickname form, the list of open rooms (spec 015), the lobby or a message; plus the
 * ghosts' labels and markers over the race (spec 049 removed the countdown). Every element is created once at
 * load, except a button per open room, made for its code and dropped with it, so that a press never
 * joins another room; nothing is created while a race runs. It holds no rule: `main.ts` gives it what to show and hears its buttons.
 */
import type { Box } from '../net/markers';
import type { QuickId } from '../net/quick';
import { MAX_GHOSTS } from '../render/ghosts';
import { clampLabel } from './online-layout';
import { createQuickChoice, onPress, type QuickChoiceView } from './quick-dom';
import { QUICK_OPEN_GUARD_MS, lobbyButtonsMoved, lobbySideBySide } from './lobby-layout';
import { createCountLine, type CountLineView } from './count-line-dom';
import { COUNT_MARKS, countLine, REMATCH_SECONDS } from './room-line';
import type { Viewport } from './scoreboard-layout';
import { lobbyLineShown, lobbyLineTexts, TEXT, type Language } from './text';

export type OnlineView = 'nickname' | 'rooms' | 'lobby' | 'message' | 'join';

export interface OnlineHandlers {
  create(nickname: string): void;
  join(nickname: string, code: string): void;
  /** The list of open rooms: opened from the form, a room picked, and back to the form (spec 015). */
  openRooms(nickname: string): void;
  pick(code: string): void;
  closeRooms(): void;
  /** The host's switch "Open to everyone". */
  setOpen(open: boolean): void;
  /** Back to the title from the form or a message. */
  back(): void;
  share(): void;
  start(): void;
  leave(): void;
  /** A quick message picked in the lobby (spec 015 FR-007). */
  say(id: QuickId): void;
  /** The player typed in the nickname field (every keystroke: a reload fires no `change`). */
  typed(nickname: string): void;
  /** Whether the nickname field is valid now. */
  validate(nickname: string): boolean;
  /** The join view's Join, with the field's nickname (spec 051 FR-004). */
  joinLink(nickname: string): void;
  /** The player typed in the join view's field. */
  joinTyped(nickname: string): void;
  /** The join view's draw button: another funny nickname. */
  draw(): void;
}

/** The join view a room's link opens on (spec 051 FR-004). */
export interface JoinModel {
  readonly code: string;
  readonly heading: string;
  readonly nickname: string;
  /** One more at each draw: the field then takes `nickname`. */
  readonly draws: number;
}

/** The join view as drawn, for the snapshot. */
export interface JoinView {
  readonly nickname: string;
  readonly focused: 'join' | 'draw' | 'field' | 'back' | null;
  readonly valid: boolean;
  readonly joinRect: Box;
  readonly drawRect: Box;
  readonly backRect: Box;
}

export interface LobbyPlayer {
  readonly number: number;
  readonly text: string;
  readonly marks: string;
  /** The quick message they are saying, in place of the marks, or ''. */
  readonly says: string;
  /** `#rrggbb`. */
  readonly color: string;
}

export interface LobbyModel {
  readonly heading: string;
  readonly link: string;
  readonly players: readonly LobbyPlayer[];
  readonly message: string;
  /** The rematch count drawn in the line's place, or null (spec 051 FR-005). */
  readonly count?: CountLineView | null;
  /** Reduce effects: the count's marks enter at once. */
  readonly reduced?: boolean;
  readonly startOffered: boolean;
  /** The button's label: the host's Start, or a guest's Rematch while a count runs (spec 051). */
  readonly startLabel?: 'start' | 'rematch';
  /** A ready guest's Rematch: shown pressed, it does nothing more. */
  readonly startPressed?: boolean;
  /** The room is open to everyone. */
  readonly open: boolean;
  /** This page is the host's: it has the switch. */
  readonly switchOffered: boolean;
  /** "Share the link" is highlighted and takes the focus: the invite reached nobody (spec 051). */
  readonly shareFirst?: boolean;
}

export interface RoomEntry {
  readonly code: string;
  readonly players: number;
  readonly full: boolean;
  readonly text: string;
}

export interface RoomsModel {
  readonly rooms: readonly RoomEntry[];
  /** What the list says in place of rooms, or why a pick was refused. */
  readonly message: string | null;
}

/** The list as drawn, in order. */
export interface RoomsView extends RoomsModel {
  readonly rooms: readonly (RoomEntry & { readonly rect: Box })[];
}

export interface Label {
  readonly number: number;
  readonly x: number;
  readonly y: number;
  readonly text: string;
  /** The quick message the player is saying, over the nickname, or ''. */
  readonly says: string;
  readonly color: string;
  readonly opacity: number;
}

export interface Marker {
  readonly number: number;
  readonly box: Box;
  readonly text: string;
  /** As in `Label`; '' also when the marker found no room for it. */
  readonly says: string;
  readonly color: string;
  /** 0 to 1, 1 when absent: the day's ghost fades out at its end (spec 043 FR-004). */
  readonly opacity?: number;
}

export interface OnlineDom {
  setLanguage(language: Language): void;
  showForm(nickname: string, code: string, message: string | null): void;
  showRooms(model: RoomsModel): void;
  showLobby(model: LobbyModel): void;
  showMessage(text: string): void;
  showJoin(model: JoinModel): void;
  /** The lobby arrives from an invite at `now`: fading in, its presses guarded (spec 051 R3, R4). */
  enter(now: number, fade: boolean): void;
  /** The join view as drawn, or null. */
  joinView(): JoinView | null;
  /** The lobby's line as drawn, or null when none shows. */
  lineRect(): Box | null;
  /** The rematch count's marks as drawn in the lobby (spec 051 FR-008). */
  countMarks(): { number: number; rect: Box }[];
  hide(): void;
  setLabels(labels: readonly (Label | null)[], viewport: Viewport, horizonY: number): void;
  setMarkers(markers: readonly (Marker | null)[]): void;
  /** The view shown, and its message or hint. */
  view(): { view: OnlineView | null; message: string | null; startOffered: boolean };
  /** The list of open rooms, or null when it is not shown. */
  rooms(): RoomsView | null;
  /** The lobby's switch, or null when it is not offered. */
  switchView(): { on: boolean; rect: Box } | null;
  /** Closes the lobby's choice of quick messages. */
  closeQuick(): void;
  /** The lobby's messages button and open choice, null when not shown. */
  quickView(): { readonly button: Box | null; readonly choice: QuickChoiceView | null };
  /** Where player `number`'s quick message is drawn, null where it is not. */
  saysRects(number: number): Readonly<Record<'line' | 'label' | 'marker', Box | null>>;
}

/** The draw button's die, drawn in code (spec 051 FR-004). */
const DIE_SVG =
  '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">' +
  '<rect x="3" y="3" width="18" height="18" rx="4" fill="none" stroke="currentColor" stroke-width="2"/>' +
  '<circle cx="8" cy="8" r="1.6" fill="currentColor"/><circle cx="16" cy="8" r="1.6" fill="currentColor"/>' +
  '<circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="8" cy="16" r="1.6" fill="currentColor"/>' +
  '<circle cx="16" cy="16" r="1.6" fill="currentColor"/></svg>';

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

function rectOf(node: HTMLElement): Box {
  const { x, y, width, height } = node.getBoundingClientRect();
  return { x, y, width, height };
}

/**
 * The lobby's other buttons ignore a press that starts sooner than this after the choice of quick
 * messages opened or closed: they moved, and a double tap would start the race, leave the room or
 * open it to everyone. As long as the standings' own guard.
 */
const LOBBY_GUARD_MS = 700;

/**
 * A press counts only on the button it started on, and Enter held down presses once. Views and the
 * list change under a finger or a held key, and a phone's browser gives the `click` of a tap to
 * whatever is there when the finger lifts. A press on a button that `ignored` names when it starts
 * does not count either.
 */
function guardPresses(
  root: HTMLElement,
  ignored: (button: Element, startedAt: number) => boolean,
): void {
  const buttonOf = (event: Event): Element | null =>
    event.target instanceof Element ? event.target.closest('button') : null;
  let pressed: Element | null = null;
  document.addEventListener(
    'pointerdown',
    (event) => {
      const button = buttonOf(event);
      pressed = button !== null && ignored(button, event.timeStamp) ? null : button;
    },
    true,
  );
  root.addEventListener(
    'click',
    (event) => {
      const button = buttonOf(event);
      // `detail` is 0 for a click from the keyboard or a screen reader.
      if (button === null || event.detail === 0 || button === pressed) return;
      event.preventDefault();
      event.stopPropagation();
    },
    true,
  );
  root.addEventListener('keydown', (event) => {
    if (event.repeat && event.key === 'Enter') event.preventDefault();
  });
}

export function createOnlineDom(parent: HTMLElement, handlers: OnlineHandlers): OnlineDom {
  const root = element('div', 'online', parent);
  root.hidden = true;
  /** `performance.now()` of the last time the lobby's choice opened or closed. */
  let quickMovedAt = Number.NEGATIVE_INFINITY;
  /** `performance.now()` the lobby's choice last opened, and whether the press under way is ignored. */
  let quickOpenedAt = Number.NEGATIVE_INFINITY;
  let quickPressIgnored = false;
  /** `performance.now()` the lobby arrived from an invite, or the join view opened (spec 051 R4). */
  let enteredAt = Number.NEGATIVE_INFINITY;
  let joinOpenedAt = Number.NEGATIVE_INFINITY;
  /**
   * `performance.now()` the lobby's line got or lost its text (it takes no room while empty), or
   * Start came or went, so Start and Leave moved (the owner's point of 2026-12-31 on issue #212).
   */
  let lineMovedAt = Number.NEGATIVE_INFINITY;
  // Not the messages, so a quick pick counts, nor their button, so they close and open at once.
  guardPresses(
    root,
    (button, startedAt) =>
      (startedAt - quickMovedAt < LOBBY_GUARD_MS &&
        lobby.contains(button) &&
        button !== quickButton &&
        !quick.root.contains(button)) ||
      (startedAt - enteredAt < LOBBY_GUARD_MS && lobby.contains(button)) ||
      (startedAt - lineMovedAt < LOBBY_GUARD_MS && (button === start || button === leave)) ||
      (startedAt - joinOpenedAt < LOBBY_GUARD_MS && button === joinButton),
  );
  const panel = element('div', 'online-panel', root);

  // The nickname form.
  const form = element('form', 'online-form', panel);
  form.noValidate = true;
  const formHeading = element('h2', 'online-heading', form);
  const nickLabel = element('label', 'online-label', form);
  const nickText = element('span', '', nickLabel);
  const nickInput = element('input', 'online-input', nickLabel);
  nickInput.setAttribute('autocomplete', 'nickname');
  nickInput.maxLength = 24;
  nickInput.spellcheck = false;
  const hint = element('p', 'online-hint', form);
  const create = element('button', 'online-button', form);
  create.type = 'button';
  const codeLabel = element('label', 'online-label', form);
  const codeText = element('span', '', codeLabel);
  const codeRow = element('div', 'online-row', codeLabel);
  const codeInput = element('input', 'online-input online-code', codeRow);
  codeInput.maxLength = 4;
  codeInput.autocapitalize = 'characters';
  codeInput.autocomplete = 'off';
  codeInput.spellcheck = false;
  const join = element('button', 'online-button', codeRow);
  join.type = 'submit';
  const openRooms = element('button', 'online-button', form);
  openRooms.type = 'button';
  const formMessage = element('p', 'online-message', form);
  const formBack = element('button', 'online-button online-secondary', form);
  formBack.type = 'button';

  // The list of open rooms.
  const rooms = element('div', 'online-rooms', panel);
  const roomsHeading = element('h2', 'online-heading', rooms);
  const roomsMessage = element('p', 'online-message', rooms);
  roomsMessage.setAttribute('role', 'status');
  // Takes the focus when the list opens and when the focused room goes, so Enter joins nothing.
  const roomList = element('div', 'online-room-list', rooms);
  roomList.tabIndex = -1;
  const roomsCreate = element('button', 'online-button', rooms);
  roomsCreate.type = 'button';
  const roomsBack = element('button', 'online-button online-secondary', rooms);
  roomsBack.type = 'button';
  const roomButtons = new Map<string, HTMLButtonElement>();
  let roomsShown: RoomsModel = { rooms: [], message: null };

  // The lobby.
  const lobby = element('div', 'online-lobby', panel);
  // Two columns on a phone held sideways (issue #212): the room, its link, its switch and the
  // messages at the left; the players, the line, Start and Leave at the right. Elsewhere both
  // wrappers are `display: contents` and `order` keeps one column (`style.css`).
  const roomSide = element('div', 'online-side online-side-room', lobby);
  const playersSide = element('div', 'online-side online-side-players', lobby);
  const lobbyHeading = element('h2', 'online-heading', roomSide);
  const linkRow = element('div', 'online-row', roomSide);
  const link = element('input', 'online-input online-link', linkRow);
  link.readOnly = true;
  const share = element('button', 'online-button', linkRow);
  share.type = 'button';
  const state = element('p', 'online-state', roomSide);
  const openSwitch = element('button', 'online-button online-secondary is-switch', roomSide);
  openSwitch.type = 'button';
  openSwitch.setAttribute('role', 'switch');
  const list = element('ol', 'online-players', playersSide);
  const rows = Array.from({ length: 8 }, () => {
    const li = element('li', 'online-player', list);
    const swatch = element('span', 'online-swatch', li);
    const name = element('span', 'online-name', li);
    const marks = element('span', 'online-marks', li);
    return { li, swatch, name, marks, number: 0 };
  });
  const quickButton = element('button', 'online-button online-secondary online-quick', roomSide);
  quickButton.type = 'button';
  const quick = createQuickChoice(roomSide, (id) => {
    if (quickPressIgnored) quickPressIgnored = false;
    else handlers.say(id);
  });
  // The lobby's line keeps the height of its longest text while it shows one (issue #212's point 2):
  // every text it can show stands invisible in the same grid cell, so nothing moves when one gives
  // way to another; with no text it is hidden and takes no room.
  const lobbyMessage = element('p', 'online-message online-reserved', playersSide);
  const lobbyReserve = element('span', 'online-reserve', lobbyMessage);
  lobbyReserve.setAttribute('aria-hidden', 'true');
  // The line's text, or the rematch count with its marks (spec 051 FR-005).
  const lobbyCount = createCountLine('online-reserved-text');
  lobbyMessage.append(lobbyCount.element);
  const actions = element('div', 'online-actions', playersSide);
  const start = element('button', 'online-button online-start', actions);
  start.type = 'button';
  const leave = element('button', 'online-button online-secondary online-leave', actions);
  leave.type = 'button';

  // The join view (spec 051 FR-004): the room, a nickname drawn or saved, one large Join, Back.
  const joinForm = element('form', 'online-join', panel);
  joinForm.noValidate = true;
  const joinHeading = element('h2', 'online-heading', joinForm);
  const joinLabel = element('label', 'online-label', joinForm);
  const joinText = element('span', '', joinLabel);
  const joinRow = element('div', 'online-row', joinForm);
  const joinInput = element('input', 'online-input', joinRow);
  joinInput.setAttribute('autocomplete', 'nickname');
  joinInput.maxLength = 24;
  joinInput.spellcheck = false;
  joinLabel.htmlFor = 'online-join-nickname';
  joinInput.id = 'online-join-nickname';
  const drawButton = element('button', 'online-button online-draw', joinRow);
  drawButton.type = 'button';
  drawButton.innerHTML = DIE_SVG;
  const joinHint = element('p', 'online-hint', joinForm);
  const joinButton = element('button', 'online-button online-start online-join-button', joinForm);
  joinButton.type = 'submit';
  const joinBack = element('button', 'online-button online-secondary', joinForm);
  joinBack.type = 'button';
  let joinDraws = -1;

  // A message alone (another tab took the seat).
  const messageBox = element('div', 'online-alone', panel);
  const messageText = element('p', 'online-message', messageBox);
  const messageBack = element('button', 'online-button online-secondary', messageBox);
  messageBack.type = 'button';

  // Over the race: the labels and the markers.
  const labels = Array.from({ length: MAX_GHOSTS }, () => {
    const node = element('div', 'ghost-label', parent);
    node.hidden = true;
    const says = element('div', 'ghost-says', node);
    const name = element('div', '', node);
    return { node, says, name, number: 0, width: 0, height: 0 };
  });
  const markers = Array.from({ length: MAX_GHOSTS }, () => {
    const node = element('div', 'ghost-marker', parent);
    node.hidden = true;
    const says = element('div', 'ghost-says', node);
    const name = element('div', '', node);
    return { node, says, name, number: 0 };
  });

  let language: Language = 'en';
  let shown: OnlineView | null = null;
  let message: string | null = null;
  let offered = false;

  function validate(): void {
    const ok = handlers.validate(nickInput.value);
    hint.classList.toggle('is-wrong', !ok && nickInput.value.trim() !== '');
    create.disabled = !ok;
    openRooms.disabled = !ok;
    join.disabled = !ok || codeInput.value.trim().length !== 4;
  }
  function validateJoin(): void {
    const ok = handlers.validate(joinInput.value);
    joinHint.classList.toggle('is-wrong', !ok);
    joinHint.hidden = ok;
    joinButton.disabled = !ok;
  }
  joinInput.addEventListener('input', () => {
    handlers.joinTyped(joinInput.value);
    validateJoin();
  });
  drawButton.addEventListener('click', () => handlers.draw());
  joinForm.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!joinButton.disabled) handlers.joinLink(joinInput.value);
  });
  joinBack.addEventListener('click', () => handlers.back());
  nickInput.addEventListener('input', () => {
    handlers.typed(nickInput.value);
    validate();
  });
  codeInput.addEventListener('input', () => {
    codeInput.value = codeInput.value.toUpperCase();
    validate();
  });
  create.addEventListener('click', () => handlers.create(nickInput.value));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!join.disabled) handlers.join(nickInput.value, codeInput.value);
  });
  openRooms.addEventListener('click', () => handlers.openRooms(nickInput.value));
  roomsCreate.addEventListener('click', () => handlers.create(nickInput.value));
  roomsBack.addEventListener('click', () => handlers.closeRooms());
  openSwitch.addEventListener('click', () =>
    handlers.setOpen(openSwitch.getAttribute('aria-checked') !== 'true'),
  );
  formBack.addEventListener('click', () => handlers.back());
  messageBack.addEventListener('click', () => handlers.back());
  share.addEventListener('click', () => handlers.share());
  start.addEventListener('click', () => {
    if (!start.disabled && !start.classList.contains('is-pressed')) handlers.start();
  });
  leave.addEventListener('click', () => handlers.leave());
  link.addEventListener('focus', () => link.select());
  onPress(quickButton, () => openQuick(quick.root.hidden !== false));
  // A press on the list starting in its first moments does nothing in the two columns (issue #212):
  // the list opens where the column's other rows were, under the second tap of a double tap.
  quick.root.addEventListener(
    'pointerdown',
    (event) => {
      const at = event.timeStamp;
      quickPressIgnored =
        lobbySideBySide(window.innerWidth, window.innerHeight) &&
        at >= quickOpenedAt &&
        at - quickOpenedAt < QUICK_OPEN_GUARD_MS;
    },
    true,
  );
  quick.root.addEventListener('keydown', () => (quickPressIgnored = false), true);

  function openQuick(open: boolean): void {
    // A pick by keyboard leaves the focus on the button, not on a message gone.
    if (!open && quick.root.contains(document.activeElement)) quickButton.focus();
    if (open && quick.root.hidden) quickOpenedAt = performance.now();
    if (quick.root.hidden === open) quickMovedAt = performance.now();
    quick.root.hidden = !open;
    quickButton.setAttribute('aria-expanded', String(open));
  }
  openQuick(false);

  /** Writes `text`; true when it changed. */
  function setText(node: HTMLElement, text: string): boolean {
    if (node.textContent === text) return false;
    node.textContent = text;
    return true;
  }

  function setLanguage(next: Language): void {
    language = next;
    const text = TEXT[language];
    setText(formHeading, text.together);
    setText(nickText, text.nickname);
    setText(hint, text.nicknameHint);
    setText(create, text.createRoom);
    setText(codeText, text.roomCode);
    codeInput.placeholder = 'ABCD';
    setText(join, text.join);
    setText(openRooms, text.openRooms);
    setText(roomsHeading, text.openRooms);
    setText(roomsCreate, text.createRoom);
    setText(roomsBack, text.back);
    setText(openSwitch, text.openSwitch);
    setText(formBack, text.back);
    setText(share, text.shareLink);
    setText(start, text.startRace);
    setText(leave, text.leave);
    setText(messageBack, text.menu);
    setText(quickButton, text.messages);
    setText(joinText, text.nickname);
    setText(joinHint, text.nicknameHint);
    setText(joinButton, text.join);
    setText(joinBack, text.back);
    // The count with the longest name, "15" and its 8 marks is one of the texts the line keeps room for.
    const longest = createCountLine('');
    longest.set(
      {
        text: '',
        count: countLine(text, 'W'.repeat(12), REMATCH_SECONDS),
        marks: Array.from({ length: COUNT_MARKS }, (_, i) => ({ number: i + 1, color: '' })),
      },
      true,
    );
    lobbyReserve.replaceChildren(
      ...lobbyLineTexts(text).map((line) => {
        const span = document.createElement('span');
        span.textContent = line;
        return span;
      }),
      longest.element,
    );
    drawButton.setAttribute('aria-label', text.drawNickname);
    drawButton.title = text.drawNickname;
    quick.setLanguage(language);
  }

  function show(view: OnlineView | null): void {
    shown = view;
    root.hidden = view === null;
    form.hidden = view !== 'nickname';
    rooms.hidden = view !== 'rooms';
    lobby.hidden = view !== 'lobby';
    messageBox.hidden = view !== 'message';
    joinForm.hidden = view !== 'join';
    if (view !== 'lobby') root.classList.remove('fade-in');
  }

  function roomButton(code: string): HTMLButtonElement {
    const button = document.createElement('button');
    button.className = 'online-button online-room';
    button.type = 'button';
    // `aria-disabled` and not `disabled`: a focused room that fills up keeps the focus.
    button.addEventListener('click', () => {
      if (button.getAttribute('aria-disabled') !== 'true') handlers.pick(code);
    });
    roomButtons.set(code, button);
    return button;
  }

  /** The rooms' buttons in order, those that stay not moved, so the focus stays where it is. */
  function placeRooms(entries: readonly RoomEntry[]): void {
    const focused = document.activeElement;
    for (const [code, button] of roomButtons) {
      if (entries.some((entry) => entry.code === code)) continue;
      button.remove();
      roomButtons.delete(code);
    }
    let next = roomList.firstElementChild;
    for (const { code, full, text } of entries) {
      const button = roomButtons.get(code) ?? roomButton(code);
      setText(button, text);
      button.setAttribute('aria-disabled', String(full));
      if (button === next) next = next.nextElementSibling;
      else roomList.insertBefore(button, next);
    }
    if (focused instanceof HTMLElement && focused.classList.contains('online-room'))
      (focused.isConnected ? focused : roomList).focus({ preventScroll: true });
  }

  return {
    setLanguage,
    showForm(nickname, code, text) {
      const first = shown !== 'nickname';
      if (first) {
        nickInput.value = nickname;
        codeInput.value = code;
      }
      formMessage.textContent = text ?? '';
      formMessage.hidden = text === null;
      message = text;
      show('nickname');
      validate();
      if (first) (nickname === '' ? nickInput : code === '' ? create : join).focus();
    },
    showRooms(model) {
      const first = shown !== 'rooms';
      placeRooms(model.rooms);
      setText(roomsMessage, model.message ?? '');
      roomsMessage.hidden = model.message === null;
      roomsShown = model;
      message = null;
      show('rooms');
      if (first) roomList.focus();
    },
    showLobby(model) {
      const first = shown !== 'lobby';
      setText(lobbyHeading, model.heading);
      if (link.value !== model.link) link.value = model.link;
      rows.forEach((row, i) => {
        const player = model.players[i];
        row.li.hidden = player === undefined;
        if (!player) return;
        setText(row.name, player.text);
        row.number = player.number;
        setText(row.marks, player.says || player.marks);
        row.marks.classList.toggle('is-said', player.says !== '');
        if (row.swatch.style.background !== player.color)
          row.swatch.style.background = player.color;
      });
      lobbyCount.set(
        { text: model.message, count: model.count?.count ?? null, marks: model.count?.marks ?? [] },
        model.reduced === true,
      );
      // With nothing to say the line takes no room; with a text it keeps its longest one's height.
      const lineShown = lobbyLineShown(model.message);
      const moved = lobbyButtonsMoved(
        { lineShown: !lobbyMessage.hidden, startShown: !start.hidden },
        { lineShown, startShown: model.startOffered },
      );
      if (moved && !first) lineMovedAt = performance.now();
      lobbyMessage.hidden = !lineShown;
      message = model.message === '' ? null : model.message;
      setText(state, TEXT[language][model.open ? 'roomOpen' : 'roomPrivate']);
      openSwitch.setAttribute('aria-checked', String(model.open));
      openSwitch.hidden = !model.switchOffered;
      start.hidden = !model.startOffered;
      start.disabled = !model.startOffered;
      setText(start, TEXT[language][model.startLabel === 'rematch' ? 'rematch' : 'startRace']);
      const pressed = model.startPressed === true;
      if (start.classList.contains('is-pressed') !== pressed) {
        start.classList.toggle('is-pressed', pressed);
        start.setAttribute('aria-pressed', String(pressed));
      }
      offered = model.startOffered;
      const shareFirst = model.shareFirst === true;
      const lit = share.classList.contains('is-highlighted');
      share.classList.toggle('is-highlighted', shareFirst);
      show('lobby');
      // Share takes the focus when the invite reached nobody (spec 051 FR-002, FR-003).
      if (shareFirst && !lit) share.focus({ preventScroll: true });
      if (!first) return;
      openQuick(false);
      (model.startOffered && !shareFirst ? start : share).focus();
    },
    showJoin(model) {
      const first = shown !== 'join';
      setText(joinHeading, model.heading);
      if (first || model.draws !== joinDraws) joinInput.value = model.nickname;
      joinDraws = model.draws;
      message = null;
      show('join');
      validateJoin();
      if (!first) return;
      joinOpenedAt = performance.now();
      // Join holds the focus, the field none, so no phone raises its keyboard over it.
      joinButton.focus({ preventScroll: true });
    },
    enter(now, fade) {
      enteredAt = now;
      root.classList.toggle('fade-in', fade);
    },
    joinView() {
      if (shown !== 'join') return null;
      const active = document.activeElement;
      const focused =
        active === joinButton
          ? 'join'
          : active === drawButton
            ? 'draw'
            : active === joinInput
              ? 'field'
              : active === joinBack
                ? 'back'
                : null;
      return {
        nickname: joinInput.value,
        focused,
        valid: !joinButton.disabled,
        joinRect: rectOf(joinButton),
        drawRect: rectOf(drawButton),
        backRect: rectOf(joinBack),
      };
    },
    lineRect: () => (shown === 'lobby' && !lobbyMessage.hidden ? rectOf(lobbyMessage) : null),
    countMarks: () => (shown === 'lobby' && !lobbyMessage.hidden ? lobbyCount.marks() : []),
    showMessage(text) {
      setText(messageText, text);
      message = text;
      show('message');
      messageBack.focus();
    },
    hide() {
      show(null);
      message = null;
      offered = false;
    },
    setLabels(items, viewport, horizonY) {
      labels.forEach((label, i) => {
        const item = items[i] ?? null;
        const { node } = label;
        node.hidden = item === null;
        if (item === null) return;
        label.number = item.number;
        const renamed = setText(label.name, item.text);
        const changed = setText(label.says, item.says) || renamed;
        let at = { x: item.x, y: item.y };
        if (item.says !== '') {
          // Measured once per message: reading a size makes the browser lay the page out.
          if (changed) {
            label.width = node.offsetWidth;
            label.height = node.offsetHeight;
          }
          at = clampLabel(at.x, at.y, label.width, label.height, viewport, horizonY);
        }
        node.style.transform = `translate(${Math.round(at.x)}px, ${Math.round(at.y)}px) translate(-50%, -100%)`;
        node.style.color = item.color;
        node.style.opacity = String(item.opacity);
      });
    },
    setMarkers(items) {
      markers.forEach((marker, i) => {
        const item = items[i] ?? null;
        marker.node.hidden = item === null;
        if (item === null) return;
        marker.number = item.number;
        setText(marker.name, item.text);
        setText(marker.says, item.says);
        const style = marker.node.style;
        style.left = `${item.box.x}px`;
        style.top = `${item.box.y}px`;
        style.width = `${item.box.width}px`;
        style.height = `${item.box.height}px`;
        style.borderColor = item.color;
        style.opacity = String(item.opacity ?? 1);
      });
    },
    view: () => ({ view: shown, message, startOffered: offered }),
    rooms() {
      if (shown !== 'rooms') return null;
      return {
        message: roomsShown.message,
        rooms: roomsShown.rooms.map((room) => ({
          ...room,
          rect: rectOf(roomButtons.get(room.code) ?? roomList),
        })),
      };
    },
    switchView() {
      if (shown !== 'lobby' || openSwitch.hidden) return null;
      return { on: openSwitch.getAttribute('aria-checked') === 'true', rect: rectOf(openSwitch) };
    },
    closeQuick: () => openQuick(false),
    quickView: () => ({
      button: shown === 'lobby' ? rectOf(quickButton) : null,
      choice: shown === 'lobby' ? quick.view() : null,
    }),
    saysRects(number) {
      const saysOf = (all: typeof markers): Box | null => {
        const says = all.find((one) => !one.node.hidden && one.number === number)?.says;
        return says?.textContent ? rectOf(says) : null;
      };
      const line = rows.find((row) => !row.li.hidden && row.number === number)?.marks;
      return {
        line: shown === 'lobby' && line?.classList.contains('is-said') ? rectOf(line) : null,
        label: saysOf(labels),
        marker: saysOf(markers),
      };
    },
  };
}
