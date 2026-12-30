/**
 * Spec 042 FR-008: anywhere on the road, through every change of place, the places cost at most 12
 * draw calls more than the countryside alone at the same road distance. Each model with an object in
 * the window is one instanced mesh (a mesh with none is skipped), the shore is two ribbons, and
 * while two outlines cross on the horizon there is one more.
 */
import { describe, expect, it } from 'vitest';
import { ASSETS } from '../../src/assets/manifest';
import {
  PLACE_KINDS,
  placeLandscapeWindow,
  shoreOffset,
  type PlaceKind,
} from '../../src/core/place-scenery';
import { ROAD_LAYOUT } from '../../src/core/road';
import { LANDSCAPE_KINDS, landscapeWindow, type LandscapeKind } from '../../src/core/scenery';
import { modelOf } from '../../src/render/landscape-fit';
import { OUTLINE_LEAD, outlineShares } from '../../src/render/place-look';
import { buildPlaceModel } from '../../src/render/place-models';
import { drawnSource } from '../../src/render/place-view';

const LIMIT = 12;
const RIBBONS = 2;

const MODELS = new Map<LandscapeKind | PlaceKind, number>();
for (const kind of LANDSCAPE_KINDS) {
  const source = ASSETS[`scenery.${kind}`];
  MODELS.set(kind, source.kind === 'gltf-set' ? source.urls.length : 1);
}
for (const kind of PLACE_KINDS) MODELS.set(kind, buildPlaceModel(kind).length);

type Window = ReturnType<typeof placeLandscapeWindow> | ReturnType<typeof landscapeWindow>;

/** The instanced meshes that draw a window's objects. */
const meshes = (items: Window): number =>
  new Set(items.map((item) => `${item.kind}-${modelOf(item, MODELS.get(item.kind)!)}`)).size;

describe('the places’ draw calls (spec 042 FR-008)', () => {
  it('stay within 12 of the countryside’s, in every place and through every change', () => {
    let worst = { extra: 0, seed: 0, anchor: 0 };
    for (let seed = 1; seed <= 60; seed++) {
      const source = drawnSource(seed, null);
      for (let anchor = 30; anchor < 9000; anchor += 40) {
        const places = placeLandscapeWindow(seed, ROAD_LAYOUT, anchor, true, source);
        const country = landscapeWindow(seed, ROAD_LAYOUT, anchor, true);
        let shore = false;
        for (let s = anchor - 30; s <= anchor + 120 && !shore; s += 15) {
          shore = shoreOffset(seed, ROAD_LAYOUT, s, source) < 120;
        }
        const outlines = Object.values(outlineShares(source(anchor + OUTLINE_LEAD)));
        const extra =
          meshes(places) -
          meshes(country) +
          (shore ? RIBBONS : 0) +
          outlines.filter((share) => share > 0).length -
          1;
        if (extra > worst.extra) worst = { extra, seed, anchor };
      }
    }
    expect(worst.extra, `seed ${worst.seed} at ${worst.anchor} m`).toBeLessThanOrEqual(LIMIT);
    expect(worst.extra).toBeGreaterThan(5);
  }, 60_000);
});
