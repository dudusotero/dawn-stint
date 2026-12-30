import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PALETTE, isBaseSwatch, isSwatch } from '../../src/assets/palette';
import { BARRIER_COLOUR, BARRIER_SNOW } from '../../src/render/props';
import { COLOURS, SNOW } from '../../src/render/road-mesh';
import { SKY_KEYS } from '../../src/render/day-sky';
import { DUST_COLOUR, TRACK_COLOUR } from '../../src/render/dust-trail';
import { LANDSCAPE_SNOW } from '../../src/render/landscape-fit';

function hexOf(r: number, g: number, b: number): number {
  return (r << 16) | (g << 8) | b;
}

/** A colour's linear channels, `share` of the way to the snow's tint, as the shader mixes them. */
function under(colour: number, snow: { tint: number; mix: number } | undefined, cover: number) {
  const linear = (hex: number) =>
    [16, 8, 0].map((shift) => {
      const c = ((hex >> shift) & 255) / 255;
      return c < 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
  const tint = linear(snow?.tint ?? 0);
  const share = Math.min(1, cover * (snow?.mix ?? 0));
  return linear(colour).map((c, i) => c + (tint[i]! - c) * share);
}

function contrast(a: number[], b: number[]): number {
  const light = ([r, g, bl]: number[]) => 0.2126 * r! + 0.7152 * g! + 0.0722 * bl! + 0.05;
  return Math.max(light(a), light(b)) / Math.min(light(a), light(b));
}

describe('the road is readable at every snow cover (spec 018 FR-003, US1-4)', () => {
  it('keeps the lines off the asphalt and one tone of the barriers off the ground', () => {
    for (let percent = 0; percent <= 100; percent++) {
      const cover = percent / 100;
      const asphalt = under(COLOURS.asphalt, SNOW.asphalt, cover);
      expect(contrast(under(COLOURS.line, undefined, cover), asphalt)).toBeGreaterThan(2.8);
      const side = under(BARRIER_COLOUR, BARRIER_SNOW, cover);
      const steel = under(BARRIER_COLOUR, undefined, cover);
      for (const ground of [
        under(COLOURS.ground, SNOW.ground, cover),
        under(COLOURS.shoulder, SNOW.shoulders, cover),
      ]) {
        const best = Math.max(contrast(side, ground), contrast(steel, ground));
        expect(best, `cover ${cover}`).toBeGreaterThan(1.55);
      }
    }
  });
});

describe('the palette (spec 010 FR-001, SC-001; spec 042 FR-006)', () => {
  it('keeps the 32 base swatches and adds a table of at most 12 per new place', () => {
    expect(Object.keys(PALETTE.swatches).length).toBe(32);
    expect(PALETTE.id).toBe('dawn-2');
    const tables = Object.values(PALETTE.places) as Readonly<Record<string, number>>[];
    for (const table of tables) expect(Object.keys(table).length).toBeLessThanOrEqual(12);
    const total = 32 + tables.reduce((n, table) => n + Object.keys(table).length, 0);
    expect(total).toBeLessThanOrEqual(68);
    expect(Object.keys(PALETTE.places).every((p) => ['coast', 'desert', 'city'].includes(p))).toBe(
      true,
    );
  });

  it('gives the desert and the city a table each, with the city’s four wall colours told apart', () => {
    expect(Object.keys(PALETTE.places).sort()).toEqual(['city', 'coast', 'desert']);
    for (const table of [PALETTE.places.desert, PALETTE.places.city]) {
      expect(Object.keys(table).length).toBe(12);
      expect(new Set(Object.values(table)).size).toBe(12);
    }
    const walls = [
      PALETTE.places.city.sand,
      PALETTE.places.city.brick,
      PALETTE.places.city.teal,
      PALETTE.places.city.mustard,
    ];
    expect(new Set(walls).size).toBe(4);
    expect(PALETTE.places.desert.ground).toBe(0xc98f55);
  });

  it('holds every colour of the stylesheet, alpha aside', () => {
    const css = readFileSync('src/style.css', 'utf8');
    const colours: number[] = [];
    for (const [, hex] of css.matchAll(/#([0-9a-fA-F]{6})\b/g))
      colours.push(parseInt(hex ?? '', 16));
    for (const [, r, g, b] of css.matchAll(/rgba?\((\d+),\s*(\d+),\s*(\d+)/g)) {
      colours.push(hexOf(Number(r), Number(g), Number(b)));
    }
    expect(css).not.toMatch(/#[0-9a-fA-F]{3}\b(?![0-9a-fA-F])/);
    expect(colours.length).toBeGreaterThan(10);
    for (const colour of colours) expect(isBaseSwatch(colour), colour.toString(16)).toBe(true);
  });

  it('holds every surface colour of the scene built by code', () => {
    const scene = [
      ...Object.values(COLOURS),
      ...Object.values(SNOW).map((s) => s.tint),
      BARRIER_COLOUR,
      BARRIER_SNOW.tint,
      DUST_COLOUR,
      TRACK_COLOUR,
      LANDSCAPE_SNOW.tint,
      ...SKY_KEYS.map((k) =>
        hexOf(
          Math.round(k.mountains.r * 255),
          Math.round(k.mountains.g * 255),
          Math.round(k.mountains.b * 255),
        ),
      ),
    ];
    for (const colour of scene) expect(isSwatch(colour), colour.toString(16)).toBe(true);
  });
});
