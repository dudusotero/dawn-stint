import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PALETTE, isSwatch } from '../../src/assets/palette';
import { BARRIER_COLOUR } from '../../src/render/props';
import { COLOURS, SNOW } from '../../src/render/road-mesh';
import { SKY_KEYS } from '../../src/render/day-sky';
import { DUST_COLOUR, TRACK_COLOUR } from '../../src/render/dust-trail';
import { LANDSCAPE_SNOW } from '../../src/render/landscape-fit';

function hexOf(r: number, g: number, b: number): number {
  return (r << 16) | (g << 8) | b;
}

describe('the palette (spec 010 FR-001, SC-001)', () => {
  it('has at most 32 named colours', () => {
    expect(Object.keys(PALETTE.swatches).length).toBeLessThanOrEqual(32);
    expect(PALETTE.id).toBe('dawn-1');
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
    for (const colour of colours) expect(isSwatch(colour), colour.toString(16)).toBe(true);
  });

  it('holds every surface colour of the scene built by code', () => {
    const scene = [
      ...Object.values(COLOURS),
      ...Object.values(SNOW).map((s) => s.tint),
      BARRIER_COLOUR,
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
