/**
 * The races a page counted in one room for "Best of three" (spec 051 FR-008), pure and in page memory
 * only: a race counts when the player raced it from its start and their own end is not Left
 * (`released`) or Stopped driving (`stopped`). Another room, or the same code made again (its race
 * numbers start again), starts the count again.
 */
import type { EndKind } from './standings';

/** The counted races `bestOfThree` asks for. */
export const BEST_OF_THREE_RACES = 3;

export interface RoomRaces {
  readonly code: string;
  /** The last race of the room seen ended, so it is counted once. */
  readonly lastId: number;
  /** That race's seed, so a room made again that reuses the race number is told apart. */
  readonly lastSeed: number | null;
  readonly races: number;
}

/** Whether an own end counts. */
export function counts(kind: EndKind): boolean {
  return kind !== 'released' && kind !== 'stopped';
}

/**
 * The count after race `id` (on `seed`) of room `code` ended for the player with `kind` (null while it
 * has not): the same object when nothing changes. The same number on another seed is a room made
 * again under the code, whose race counts as its first.
 */
export function countRoomRace(
  before: RoomRaces | null,
  code: string,
  id: number,
  kind: EndKind | null,
  seed: number | null = null,
): RoomRaces | null {
  if (kind === null) return before;
  const sameRoom = before !== null && before.code === code;
  if (sameRoom && before.lastId === id && before.lastSeed === seed) return before;
  const same = sameRoom && id > before.lastId;
  const races = (same ? before.races : 0) + (counts(kind) ? 1 : 0);
  return { code, lastId: id, lastSeed: seed, races };
}

/** Whether the count earns "Best of three". */
export function earnsBestOfThree(count: RoomRaces | null): boolean {
  return count !== null && count.races >= BEST_OF_THREE_RACES;
}
