/**
 * The quick messages' rules (spec 015 FR-005, FR-006, FR-008; research R7 to R9): the keys, one a
 * second per player, what shows for 4 s, and which arrivals a page shows. Only a message's number
 * travels; its text is the reader's page's. Pure, used by the relay and the pages.
 */
export const QUICK_COUNT = 8;
/** A player's next message passes this long after the one before. */
export const QUICK_GAP_MS = 1000;
/** A message shows this long. */
export const SHOW_MS = 4000;
/** A page without a frame for longer than this was frozen, and is awake again this long after. */
export const WAKE_MS = 1000;

export type QuickId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

/** A player's latest message. */
export interface Said {
  readonly id: QuickId;
  /** `performance.now()` of its arrival. */
  readonly at: number;
}

/** The latest message of each player number. */
export type SaidByNumber = ReadonlyMap<number, Said>;

/** When the page drew, by `Date.now()`: the other clock may stand still while a computer sleeps. */
export interface Awake {
  readonly lastFrame: number;
  /** The first frame after the last gap of more than `WAKE_MS`. */
  readonly since: number;
}

export const NEVER_AWAKE: Awake = {
  lastFrame: Number.NEGATIVE_INFINITY,
  since: Number.NEGATIVE_INFINITY,
};

export interface KeyPress {
  readonly code: string;
  readonly repeat: boolean;
  readonly ctrlKey: boolean;
  readonly altKey: boolean;
  readonly metaKey: boolean;
  /** The key goes to a field the player can type in. */
  readonly typing: boolean;
}

/** The message a key press sends, by the key's place on the keyboard, or null. */
export function quickKey(press: KeyPress): QuickId | null {
  if (press.repeat || press.ctrlKey || press.altKey || press.metaKey || press.typing) return null;
  const digit = /^(?:Digit|Numpad)([1-8])$/.exec(press.code)?.[1];
  return digit === undefined ? null : (Number(digit) as QuickId);
}

/** Whether a player whose last message went at `last` may send one at `now`. */
export function mayPass(last: number | null, now: number): boolean {
  return last === null || now - last >= QUICK_GAP_MS;
}

/** Player `number` said `id`: it takes the place of their message before. */
export function hear(said: SaidByNumber, number: number, id: QuickId, now: number): SaidByNumber {
  return new Map(said).set(number, { id, at: now });
}

/** What player `number` is saying at `now`, or null. */
export function saidNow(said: SaidByNumber, number: number, now: number): Said | null {
  const one = said.get(number);
  return one && now - one.at < SHOW_MS ? one : null;
}

/** Without the messages of players no longer in the room: a newcomer may get their number. */
export function keepPresent(said: SaidByNumber, numbers: readonly number[]): SaidByNumber {
  return new Map([...said].filter(([number]) => numbers.includes(number)));
}

export function noteFrame(awake: Awake, now: number): Awake {
  // A clock set back counts as a gap too, or `since` would lie ahead until the clock catches up.
  const gap = Math.abs(now - awake.lastFrame);
  return { lastFrame: now, since: gap > WAKE_MS ? now : awake.since };
}

/**
 * Whether a message arriving at `now` is new to the player: a page that was frozen gets all the
 * waiting ones at once, around its first frame, and they look like any other (research R9).
 */
export function isAwake(awake: Awake, now: number): boolean {
  return now - awake.lastFrame <= WAKE_MS && now - awake.since >= WAKE_MS;
}
