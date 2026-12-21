import { describe, expect, it } from 'vitest';
import { CARS, CAR_IDS, type CarId } from '../../src/assets/cars';
import { ASSETS, type Repaint } from '../../src/assets/manifest';
import { swatch } from '../../src/assets/palette';
import { ROAD_LAYOUT, startCarPlace } from '../../src/core/road';
import { repaintRows } from '../../src/render/repaint';
import { boxOf, difference, rgb, seenFromAbove, type Rgb } from './model-colors';

const CAR_SIZE = startCarPlace(ROAD_LAYOUT);

function carModel(id: CarId) {
  const source = ASSETS[CARS[id].visual];
  if (source.kind !== 'gltf') throw new Error(`${id} must be a gltf model`);
  return source;
}

/** Every vehicle of the traffic with its main paints: at least 5% of what is seen from above. */
const TRAFFIC = (['vehicle.car', 'vehicle.van', 'vehicle.truck'] as const).flatMap((key) => {
  const source = ASSETS[key];
  if (source.kind !== 'gltf-set') throw new Error(`${key} must be a gltf-set`);
  return source.urls.map((url) => {
    const repaint: Repaint | undefined = source.repaints?.[url];
    const paints = seenFromAbove(url, repaint).filter(({ share }) => share >= 0.05);
    return { url, repaint, paints: paints.map(({ color }) => color) };
  });
});

/** Each car's main paint as the spec names it. */
const MAIN: Readonly<Record<CarId, Rgb>> = {
  earlyRiser: rgb(0xfa6b41),
  heavyweight: rgb(swatch('rose')),
  violetHour: rgb(0x6a3fc4),
};
const GROUNDS = (['asphalt', 'snow', 'slush'] as const).map((name) => rgb(swatch(name)));

describe('the cars as their models and textures give them (spec 022 FR-005)', () => {
  it.each(CAR_IDS)('%s stands out from the ground and the traffic', (id) => {
    const { url, repaint } = carModel(id);
    const seen = seenFromAbove(url, repaint).filter(({ share }) => share >= 0.05);
    // The pickup's surfaces are the lighter and darker tones of its main paint.
    const tones = new Set(repaint ? repaintRows(repaint).map((tone) => tone.join()) : []);
    if (repaint) expect(tones).toContain(MAIN[id].join());
    const own = seen.filter(({ color }) =>
      repaint ? tones.has(color.join()) : color.join() === MAIN[id].join(),
    );
    expect(own.length).toBeGreaterThan(0);
    for (const paint of [MAIN[id], ...own.map(({ color }) => color)]) {
      for (const ground of GROUNDS) expect(difference(paint, ground)).toBeGreaterThanOrEqual(40);
      for (const vehicle of TRAFFIC) {
        expect(vehicle.url).not.toBe(url);
        expect(vehicle.paints.length).toBeGreaterThan(0);
        for (const other of vehicle.paints)
          expect(difference(paint, other), vehicle.url).toBeGreaterThanOrEqual(30);
      }
    }
  });

  it('the first car is the only orange one: the kit orange of the traffic is wine red', () => {
    const red = TRAFFIC.filter(({ repaint }) => repaint);
    expect(red.map(({ url }) => url)).toEqual([
      'models/kenney-car-kit/sedan.glb',
      'models/kenney-car-kit/ambulance.glb',
      'models/kenney-car-kit/delivery-flat.glb',
      'models/kenney-car-kit/firetruck.glb',
    ]);
    const wine = rgb(0x7e1022);
    // The ambulance's stripe is drawn from a darker row of the cell (spec 024 SC-002).
    for (const { url, paints } of red)
      expect(Math.min(...paints.map((p) => difference(p, wine))), url).toBeLessThanOrEqual(5);
    for (const ground of GROUNDS) expect(difference(wine, ground)).toBeGreaterThanOrEqual(40);
    for (const { url, paints } of TRAFFIC.filter(({ repaint }) => !repaint))
      for (const paint of paints) expect(difference(wine, paint), url).toBeGreaterThanOrEqual(40);
  });

  it.each(CAR_IDS)('%s has every side within 0.05 m of the rules’ box', (id) => {
    const { url, scale } = carModel(id);
    const { min, max } = boxOf(url);
    for (const side of [max[0]!, -min[0]!])
      expect(Math.abs(side * scale - CAR_SIZE.width / 2)).toBeLessThanOrEqual(0.05);
    for (const side of [max[2]!, -min[2]!])
      expect(Math.abs(side * scale - CAR_SIZE.length / 2)).toBeLessThanOrEqual(0.05);
  });
});
