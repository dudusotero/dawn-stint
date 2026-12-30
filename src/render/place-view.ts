/**
 * The places as the presentation draws them (spec 042, plan D16): the seed's places, or one place
 * forced on the whole picture (`?place=` for the page, the countryside for the first screen, the
 * title drive and the car screen, whose road runs past its first change within a minute). Until
 * spec 042's second slice dresses them, the desert and the city are drawn as the countryside.
 * Never read by a rule or the achievements.
 */
import { placeAt, placeEverywhere, type Place, type PlaceAt } from '../core/places';
import type { PlaceSource } from '../core/place-scenery';

/** The places drawn so far (slice 1): the others are drawn as the countryside. */
const DRAWN: ReadonlySet<Place> = new Set<Place>(['country', 'coast']);

const drawnPlace = (place: Place): Place => (DRAWN.has(place) ? place : 'country');

/** The place drawn at road distance `s`. */
export function drawnAt(seed: number, forced: Place | null, s: number): PlaceAt {
  if (forced !== null) return placeEverywhere(drawnPlace(forced));
  const at = placeAt(seed, s);
  const from = drawnPlace(at.from);
  const to = drawnPlace(at.to);
  if (from === at.from && to === at.to) return at;
  return from === to ? { ...at, from, to, share: 0 } : { ...at, from, to };
}

/** `drawnAt` as a source for the core's place scenery. */
export function drawnSource(seed: number, forced: Place | null): PlaceSource {
  return (s) => drawnAt(seed, forced, s);
}
