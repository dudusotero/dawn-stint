/**
 * The game's one palette (spec 010 FR-001, spec 042 FR-006, design FR-070): every colour the game gives to a surface
 * comes from these swatches, the ground, the road and its markings, the barriers, the mountains,
 * the snow's whites, the dust and tracks, and the interface (`src/style.css`, which uses the same
 * values, alpha aside), and one table per place (spec 042) for the beach's, the desert's and the
 * city's code-built ground and models, at most 12 swatches each beside the base 32. Light keeps its own tables (the sky and the light through the day, the sun,
 * the moon, the stars, the lamps and the beam, the fog), and the Kenney models keep their own
 * colours; the swatches are chosen to sit with them. Plain numbers, `0xRRGGBB` in sRGB.
 */
export const PALETTE = Object.freeze({
  id: 'dawn-2',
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
    // The players of an online room, by number (spec 013 FR-002): bright, told apart by hue;
    // player 6 is the interface's amber (the palette holds at most 32 swatches).
    player1: 0xff6b5e,
    player2: 0x4fc3f7,
    player3: 0xffd54f,
    player4: 0x7ee08a,
    player5: 0xc792ea,
    player7: 0x5ef2d6,
    player8: 0xff7ac8,
  }),
  // The places' tables (spec 042 FR-006): the base 32 above stay as they are.
  places: Object.freeze({
    coast: Object.freeze({
      grass: 0x7f9450,
      sand: 0xe3c78e,
      wetSand: 0xc7a873,
      foam: 0xf4fbfa,
      shallowSea: 0x4fc0c4,
      sea: 0x2f95b4,
      deepSea: 0x1c5a8a,
      palmLeaf: 0x63b98a,
      palmShade: 0x378b6e,
      trunk: 0x9a6a45,
      straw: 0xd2ab66,
      roofTile: 0xc2553f,
    }),
    desert: Object.freeze({
      ground: 0xc98f55,
      redRock: 0xb95a36,
      redRockLight: 0xdf9560,
      redRockDark: 0xa9502f,
      cactus: 0x6fae62,
      cactusDark: 0x4c8a50,
      dryBush: 0xc49a55,
      dryBushDark: 0x94713a,
      adobe: 0xd99a63,
      adobeLight: 0xe3aa74,
      adobeDark: 0xb9794a,
      wood: 0x8f6040,
    }),
    city: Object.freeze({
      ground: 0x8e9389,
      pavement: 0xc9ccd1,
      kerb: 0x9a9ea6,
      sand: 0xf0c9a2,
      brick: 0xd9785a,
      teal: 0x8fc7bd,
      mustard: 0xe9c46a,
      glass: 0x587a94,
      roof: 0x8b8f96,
      leaf: 0x74c5a4,
      leafDark: 0x3f9282,
      post: 0x4a5160,
    }),
  }),
});

export type SwatchName = keyof typeof PALETTE.swatches;

/** A place with a table of its own (the countryside uses the base swatches). */
export type PaletteTable = keyof typeof PALETTE.places;
/** A swatch of a place's table, as `place.name`, e.g. `coast.sand`. */
export type PlaceSwatchName = {
  [P in PaletteTable]: `${P}.${string & keyof (typeof PALETTE.places)[P]}`;
}[PaletteTable];

/** The swatch named `name`: a base swatch, or a place's as `place.name`. */
export function swatch(name: SwatchName | PlaceSwatchName): number {
  const dot = name.indexOf('.');
  if (dot < 0) return PALETTE.swatches[name as SwatchName];
  const table = PALETTE.places[name.slice(0, dot) as PaletteTable] as Readonly<
    Record<string, number>
  >;
  const colour = table[name.slice(dot + 1)];
  if (colour === undefined) throw new Error(`No swatch ${name}`);
  return colour;
}

/** Every swatch of the palette: the base 32 and each place's table. */
export function allSwatches(): number[] {
  const tables = Object.values(PALETTE.places).flatMap((table) => Object.values(table) as number[]);
  return [...(Object.values(PALETTE.swatches) as number[]), ...tables];
}

/** Whether `colour` (`0xRRGGBB`) is one of the palette's swatches, base or of a place. */
export function isSwatch(colour: number): boolean {
  return allSwatches().includes(colour);
}

/** Whether `colour` is a base swatch (the interface's colours come only from these). */
export function isBaseSwatch(colour: number): boolean {
  return (Object.values(PALETTE.swatches) as number[]).includes(colour);
}

/** The colour of player `number` (1 to 8) in an online room. */
export function playerColor(number: number): number {
  const index = Math.min(8, Math.max(1, Math.round(number)));
  return index === 6 ? PALETTE.swatches.amber : PALETTE.swatches[`player${index}` as SwatchName];
}
