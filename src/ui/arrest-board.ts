/**
 * The race the scoreboard is written from (spec 056 FR-001 to FR-004). The race stays frozen at
 * the busting tick while the arrest scene draws its car rolling to a stop, so during the scene the
 * board takes the scene car's speed and everything else from the race; while another player is
 * watched (or with no scene) it is the race as given. Pure: a copy, the race is never changed.
 */
interface WithSpeed {
  readonly car: { readonly speed: number };
}

export function boardRace<R extends WithSpeed>(
  race: R | undefined,
  scene: WithSpeed | null,
  watching: boolean,
): R | undefined {
  if (race === undefined || scene === null || watching) return race;
  return { ...race, car: { ...race.car, speed: scene.car.speed } };
}
