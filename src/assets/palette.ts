/**
 * The game's one palette (spec 010 FR-001, design FR-070): every colour the game gives to a surface
 * comes from these swatches, the ground, the road and its markings, the barriers, the mountains,
 * the snow's whites, the dust and tracks, and the interface (`src/style.css`, which uses the same
 * values, alpha aside). Light keeps its own tables (the sky and the light through the day, the sun,
 * the moon, the stars, the lamps and the beam, the fog), and the Kenney models keep their own
 * colours; the swatches are chosen to sit with them. Plain numbers, `0xRRGGBB` in sRGB.
 */
export const PALETTE = Object.freeze({
  id: 'dawn-1',
  swatches: Object.freeze({
    // The interface (and the page's background, the renderer's clear colour).
    night: 0x1d2550,
    dusk: 0x26306a,
    twilight: 0x34418a,
    paper: 0xf2f3f5,
    amber: 0xffb067,
    peach: 0xffc98f,
    glow: 0xffd4a3,
    rose: 0xb8618a,
    steel: 0xb9bec4,
    // The ground and the road.
    grass: 0x58743d,
    asphalt: 0x3d4047,
    gravel: 0x7a7468,
    marking: 0xefece3,
    // The snow's whites (spec 009).
    snow: 0xf2f5fa,
    slush: 0xaeb5bd,
    drift: 0xe8edf2,
    // The mountains through the day (spec 004's sky keys).
    mountainDawn: 0x5a3f6e,
    mountainMorning: 0x5e5878,
    mountainDay: 0x5a6c88,
    mountainAfternoon: 0x5a6a86,
    mountainEvening: 0x5a4470,
    mountainDusk: 0x3a2a50,
    mountainNight: 0x121a34,
    // The lively details (spec 010 FR-003).
    dust: 0xd8c8a0,
    tracks: 0x5c6470,
  }),
});

export type SwatchName = keyof typeof PALETTE.swatches;

/** The swatch named `name`. */
export function swatch(name: SwatchName): number {
  return PALETTE.swatches[name];
}

/** Whether `colour` (`0xRRGGBB`) is one of the palette's swatches. */
export function isSwatch(colour: number): boolean {
  return (Object.values(PALETTE.swatches) as number[]).includes(colour);
}
