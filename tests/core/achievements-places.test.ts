/**
 * Spec 042 SC-004: "Grand tour" on the tick the fourth distinct place of the race is entered, and
 * "City lights" on entering a city in the night phase of the race day, both read from the race's
 * states (the rules' places, never a forced one, and the race's own tick, never the debug offset).
 */
import { describe, expect, it } from 'vitest';
import {
  ACHIEVEMENTS,
  trackRace,
  trackTick,
  type AchievementId,
} from '../../src/core/achievements';
import { TICKS_PER_SECOND } from '../../src/core/car';
import { DAY_TICKS, PHASE_STARTS, timeOfDay } from '../../src/core/day-clock';
import { PACE_SPEED } from '../../src/core/difficulty';
import { placeAt, placeNow, type Place } from '../../src/core/places';
import { createRace, type RaceState } from '../../src/core/race';
import { ACHIEVEMENT_TEXT, LANGUAGES } from '../../src/ui/text';

const NIGHT = PHASE_STARTS.find(({ phase }) => phase === 'night')!.tick;
const DUSK = PHASE_STARTS.find(({ phase }) => phase === 'dusk')!.tick;

/** The race of `seed` with its car at `distance` on `tick` (plain data, as the rules keep it). */
function at(seed: number, tick: number, distance: number): RaceState {
  const race = createRace(seed, { target: 1, weather: false });
  return { ...race, tick, car: { ...race.car, distance } };
}

/** The metres where the place at the car turns (`placeNow`) on seed `seed`'s road, up to `until`. */
function entries(seed: number, until: number): { s: number; place: Place }[] {
  const out: { s: number; place: Place }[] = [];
  let was = placeNow(placeAt(seed, 0));
  for (let s = 1; s <= until; s++) {
    const now = placeNow(placeAt(seed, s));
    if (now !== was) out.push({ s, place: now });
    was = now;
  }
  return out;
}

/** What is earned stepping from just before to the metre `s`, at `tick`. */
function earnedAt(seed: number, s: number, tick: number, from = trackRace(at(seed, 0, 0))) {
  return trackTick(from, at(seed, tick - 1, s - 1), at(seed, tick, s));
}

describe('Grand tour (FR-007)', () => {
  it('is earned on entering the fourth distinct place, not after three', () => {
    const seed = 1;
    const list = entries(seed, 8000);
    expect(list.map(({ place }) => place).slice(0, 3)).toEqual(['coast', 'city', 'desert']);
    let tracking = trackRace(at(seed, 0, 0));
    const earned: AchievementId[][] = [];
    list.slice(0, 3).forEach(({ s }, i) => {
      // Entered by day (tick 1200 onward), so no "City lights" muddles the count.
      const step = earnedAt(seed, s, 1200 + i, tracking);
      tracking = step.tracking;
      earned.push([...step.earned]);
    });
    expect(earned[0]).not.toContain('grandTour');
    expect(earned[1]).not.toContain('grandTour');
    expect(earned[2]).toContain('grandTour');
    expect(tracking.placesEntered).toEqual(['country', 'coast', 'city', 'desert']);
    // Back into a place already entered: nothing more.
    const again = trackTick(tracking, at(seed, 1300, list[2]!.s), at(seed, 1301, list[1]!.s));
    expect(again.earned).not.toContain('grandTour');
  });
});

describe('City lights (FR-007)', () => {
  const seed = 1;
  const city = entries(seed, 8000).find(({ place }) => place === 'city')!;

  it('is earned on entering a city in the night phase, not at dusk', () => {
    expect(timeOfDay(NIGHT).phase).toBe('night');
    expect(earnedAt(seed, city.s, NIGHT + 10).earned).toContain('cityLights');
    expect(earnedAt(seed, city.s, DUSK + 10).earned).not.toContain('cityLights');
    expect(earnedAt(seed, city.s, DAY_TICKS + NIGHT - 1).earned).not.toContain('cityLights');
    // Inside the city, a tick that enters nothing earns nothing.
    const inside = trackRace(at(seed, NIGHT, city.s + 50));
    const step = trackTick(inside, at(seed, NIGHT, city.s + 50), at(seed, NIGHT + 1, city.s + 51));
    expect(step.earned).not.toContain('cityLights');
  });

  it('is reached on day 1 at the pace on seed 7 (pinned; not promised on every seed)', () => {
    // A car at top speed from the start reaches `s` on tick s ÷ 40 m/s × 60.
    const atNight = (s: number) =>
      timeOfDay(Math.floor((s / PACE_SPEED) * TICKS_PER_SECOND)).phase === 'night';
    const found: number[] = [];
    for (let s = 1; s <= 60 && found.length < 3; s++) {
      const day1 = entries(s, (DAY_TICKS / TICKS_PER_SECOND) * PACE_SPEED);
      if (day1.some(({ place, s: m }) => place === 'city' && atNight(m))) found.push(s);
    }
    expect(found[0]).toBe(7);
  });
});

describe('the list (SC-004)', () => {
  it('has spec 042’s two after onARoll, named in both languages', () => {
    expect(ACHIEVEMENTS).toHaveLength(31);
    expect(ACHIEVEMENTS.slice(-6, -4)).toEqual(['grandTour', 'cityLights']);
    for (const language of LANGUAGES) {
      expect(ACHIEVEMENT_TEXT[language].grandTour.name.length).toBeGreaterThan(0);
    }
    expect(ACHIEVEMENT_TEXT.en.grandTour).toEqual({
      name: 'Grand tour',
      condition: 'Cross the four places in one race',
    });
    expect(ACHIEVEMENT_TEXT.pt.cityLights).toEqual({
      name: 'Luzes da cidade',
      condition: 'Entre em uma cidade à noite',
    });
  });
});
