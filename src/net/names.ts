/**
 * The shown names (spec 051 FR-007; research R7): the relay decides each seat's name when it joins,
 * so every page shows the same, the player's own included. A nickname another present seat already
 * shows (names compared folded: lower case, accents removed) takes the smallest number from 2 that
 * no present seat shows, the nickname cut so that the whole stays within 12 characters.
 */
import { NICKNAME_MAX, foldNickname } from './nickname';

/** The name a new seat with the nickname `typed` shows beside the present seats' `present` names. */
export function shownName(typed: string, present: readonly string[]): string {
  const taken = new Set(present.map(foldNickname));
  if (!taken.has(foldNickname(typed))) return typed;
  const letters = [...typed];
  for (let k = 2; ; k += 1) {
    const suffix = ` ${k}`;
    const room = NICKNAME_MAX - suffix.length;
    const cut = letters.slice(0, room).join('').trimEnd();
    const name = `${cut}${suffix}`;
    if (!taken.has(foldNickname(name))) return name;
  }
}
