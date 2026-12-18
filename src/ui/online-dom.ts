/**
 * Play together's screen (spec 013 FR-001 to FR-003, FR-005; research R13): one DOM overlay with
 * real inputs and buttons (so the keyboard, screen readers and phones' keyboards work as anywhere),
 * showing the nickname form, the list of open rooms (spec 015), the lobby or a message; plus the
 * countdown over the race and the ghosts' labels and markers. Every element is created once at
 * load, except a button per open room, made for its code and dropped with it, so that a press never
 * joins another room; nothing is created while a race runs. It holds no rule: `main.ts` gives it what to show and hears its buttons.
 */
import type { Box } from '../net/markers';
import { MAX_GHOSTS } from '../render/ghosts';
import { TEXT, type Language } from './text';

export type OnlineView = 'nickname' | 'rooms' | 'lobby' | 'message';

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
  /** The player typed in the nickname field (every keystroke: a reload fires no `change`). */
  typed(nickname: string): void;
  /** Whether the nickname field is valid now. */
  validate(nickname: string): boolean;
}

export interface LobbyPlayer {
  readonly text: string;
  readonly marks: string;
  /** `#rrggbb`. */
  readonly color: string;
}

export interface LobbyModel {
  readonly heading: string;
  readonly link: string;
  readonly players: readonly LobbyPlayer[];
  readonly message: string;
  readonly startOffered: boolean;
  /** The room is open to everyone. */
  readonly open: boolean;
  /** This page is the host's: it has the switch. */
  readonly switchOffered: boolean;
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
  readonly x: number;
  readonly y: number;
  readonly text: string;
  readonly color: string;
  readonly opacity: number;
}

export interface Marker {
  readonly box: Box;
  readonly text: string;
  readonly color: string;
}

export interface OnlineDom {
  setLanguage(language: Language): void;
  showForm(nickname: string, code: string, message: string | null): void;
  showRooms(model: RoomsModel): void;
  showLobby(model: LobbyModel): void;
  showMessage(text: string): void;
  hide(): void;
  setCountdown(value: number | null): void;
  setLabels(labels: readonly (Label | null)[]): void;
  setMarkers(markers: readonly (Marker | null)[]): void;
  /** The view shown, and its message or hint. */
  view(): { view: OnlineView | null; message: string | null; startOffered: boolean };
  /** The list of open rooms, or null when it is not shown. */
  rooms(): RoomsView | null;
  /** The lobby's switch, or null when it is not offered. */
  switchView(): { on: boolean; rect: Box } | null;
  /** The markers as drawn. */
  markerRects(): readonly (Box | null)[];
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

function rectOf(node: HTMLElement): Box {
  const { x, y, width, height } = node.getBoundingClientRect();
  return { x, y, width, height };
}

/**
 * A press counts only on the button it started on, and Enter held down presses once. Views and the
 * list change under a finger or a held key, and a phone's browser gives the `click` of a tap to
 * whatever is there when the finger lifts.
 */
function guardPresses(root: HTMLElement): void {
  const buttonOf = (event: Event): Element | null =>
    event.target instanceof Element ? event.target.closest('button') : null;
  let pressed: Element | null = null;
  document.addEventListener('pointerdown', (event) => (pressed = buttonOf(event)), true);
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
  guardPresses(root);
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
  const lobbyHeading = element('h2', 'online-heading', lobby);
  const linkRow = element('div', 'online-row', lobby);
  const link = element('input', 'online-input online-link', linkRow);
  link.readOnly = true;
  const share = element('button', 'online-button', linkRow);
  share.type = 'button';
  const state = element('p', 'online-state', lobby);
  const openSwitch = element('button', 'online-button online-secondary is-switch', lobby);
  openSwitch.type = 'button';
  openSwitch.setAttribute('role', 'switch');
  const list = element('ol', 'online-players', lobby);
  const rows = Array.from({ length: 8 }, () => {
    const li = element('li', 'online-player', list);
    const swatch = element('span', 'online-swatch', li);
    const name = element('span', 'online-name', li);
    const marks = element('span', 'online-marks', li);
    return { li, swatch, name, marks };
  });
  const lobbyMessage = element('p', 'online-message', lobby);
  const start = element('button', 'online-button online-start', lobby);
  start.type = 'button';
  const leave = element('button', 'online-button online-secondary', lobby);
  leave.type = 'button';

  // A message alone (another tab took the seat).
  const messageBox = element('div', 'online-alone', panel);
  const messageText = element('p', 'online-message', messageBox);
  const messageBack = element('button', 'online-button online-secondary', messageBox);
  messageBack.type = 'button';

  // Over the race: the countdown, the labels and the markers.
  const countdown = element('div', 'online-countdown', parent);
  countdown.hidden = true;
  const labels = Array.from({ length: MAX_GHOSTS }, () => {
    const label = element('div', 'ghost-label', parent);
    label.hidden = true;
    return label;
  });
  const markers = Array.from({ length: MAX_GHOSTS }, () => {
    const marker = element('div', 'ghost-marker', parent);
    marker.hidden = true;
    return marker;
  });
  const markerBoxes: (Box | null)[] = markers.map(() => null);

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
    if (!start.disabled) handlers.start();
  });
  leave.addEventListener('click', () => handlers.leave());
  link.addEventListener('focus', () => link.select());

  function setText(node: HTMLElement, text: string): void {
    if (node.textContent !== text) node.textContent = text;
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
  }

  function show(view: OnlineView | null): void {
    shown = view;
    root.hidden = view === null;
    form.hidden = view !== 'nickname';
    rooms.hidden = view !== 'rooms';
    lobby.hidden = view !== 'lobby';
    messageBox.hidden = view !== 'message';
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
        setText(row.marks, player.marks);
        if (row.swatch.style.background !== player.color)
          row.swatch.style.background = player.color;
      });
      setText(lobbyMessage, model.message);
      lobbyMessage.hidden = model.message === '';
      message = model.message === '' ? null : model.message;
      setText(state, TEXT[language][model.open ? 'roomOpen' : 'roomPrivate']);
      openSwitch.setAttribute('aria-checked', String(model.open));
      openSwitch.hidden = !model.switchOffered;
      start.hidden = !model.startOffered;
      start.disabled = !model.startOffered;
      offered = model.startOffered;
      show('lobby');
      if (first) (model.startOffered ? start : share).focus();
    },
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
    setCountdown(value) {
      countdown.hidden = value === null;
      if (value !== null) setText(countdown, String(value));
    },
    setLabels(items) {
      labels.forEach((label, i) => {
        const item = items[i] ?? null;
        label.hidden = item === null;
        if (item === null) return;
        setText(label, item.text);
        label.style.transform = `translate(${Math.round(item.x)}px, ${Math.round(item.y)}px) translate(-50%, -100%)`;
        label.style.color = item.color;
        label.style.opacity = String(item.opacity < 0.4 ? 0.6 : 1);
      });
    },
    setMarkers(items) {
      markers.forEach((marker, i) => {
        const item = items[i] ?? null;
        marker.hidden = item === null;
        markerBoxes[i] = item?.box ?? null;
        if (item === null) return;
        setText(marker, item.text);
        const style = marker.style;
        style.left = `${item.box.x}px`;
        style.top = `${item.box.y}px`;
        style.width = `${item.box.width}px`;
        style.height = `${item.box.height}px`;
        style.borderColor = item.color;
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
    markerRects: () => markerBoxes,
  };
}
