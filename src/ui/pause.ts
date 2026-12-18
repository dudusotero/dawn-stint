/**
 * When the race on top may be paused by the player (spec 017 FR-001): the one rule that Esc and P,
 * the pause button and a hidden page all pass through. Pure; the pause itself is the screen
 * machine's (`screens.ts`), never the race's state.
 */
export interface RaceOnTop {
  /** The race screen is on top. */
  readonly onTop: boolean;
  /** The race belongs to an online room, also while watching or counting down. */
  readonly online: boolean;
  /** Opened by `?race=1`, with no menu. */
  readonly noMenu: boolean;
  /** Play's opening camera move is over. */
  readonly mayTick: boolean;
  /** The race has a result. */
  readonly ended: boolean;
}

export function mayPause(race: RaceOnTop): boolean {
  return race.onTop && !race.online && !race.noMenu && race.mayTick && !race.ended;
}
