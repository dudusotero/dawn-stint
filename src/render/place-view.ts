/**
 * The places as the presentation draws them (spec 042, plan D16): the seed's places, or one place
 * forced on the whole picture (`?place=` for the page, the countryside for the first screen, the
 * title drive and the car screen, whose road runs past its first change within a minute). Never read by a rule or the achievements.
 */
import { placeAt, placeEverywhere, type Place, type PlaceAt } from '../core/places';
import type { PlaceSource } from '../core/place-scenery';

/** The place drawn at road distance `s`. */
export function drawnAt(seed: number, forced: Place | null, s: number): PlaceAt {
  return forced !== null ? placeEverywhere(forced) : placeAt(seed, s);
}

/** `drawnAt` as a source for the core's place scenery. */
export function drawnSource(seed: number, forced: Place | null): PlaceSource {
  return (s) => drawnAt(seed, forced, s);
}
