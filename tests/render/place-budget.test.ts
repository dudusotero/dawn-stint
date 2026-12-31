/**
 * Spec 042 FR-008: anywhere on the road, through every change of place, by day and at night, the
 * places cost at most 12 draw calls more than the countryside alone at the same road distance. Each
 * model with an object in the window is one instanced mesh (a mesh with none is skipped); the beach's
 * ribbon, which also carries the city's pavements, shows with a shore or a pavement in the window,
 * the sea's with a shore; at night the street lamps' pools are one more; while two outlines cross on
 * the horizon there is one more (the skyline's windows and the lighthouse's lamp are in their
 * outlines' own meshes). The budget is measured with spec 053's front of clouds hidden: its three
 * strips are drawn only while the sky closes, is closed or opens, all in the backdrop's pass, and
 * are counted by `frontMeshesShown` in tests/render/cloud-front.test.ts.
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
import { pavementWidth } from '../../src/render/shore-look';
import { shareOf } from '../../src/core/places';

const LIMIT = 12;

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
  it('stay within 12 of the countryside’s, in every place and through every change, day and night', () => {
    let worst = { extra: 0, seed: 0, anchor: 0 };
    for (let seed = 1; seed <= 60; seed++) {
      const source = drawnSource(seed, null);
      for (let anchor = 30; anchor < 9000; anchor += 40) {
        const places = placeLandscapeWindow(seed, ROAD_LAYOUT, anchor, true, source);
        const country = landscapeWindow(seed, ROAD_LAYOUT, anchor, true);
        let shore = false;
        let pavement = false;
        for (let s = anchor - 30; s <= anchor + 120; s += 15) {
          shore ||= shoreOffset(seed, ROAD_LAYOUT, s, source) < 120;
          pavement ||= pavementWidth(shareOf(source(s), 'city')) > 0;
        }
        const pools = places.some((item) => item.kind === 'streetLamp');
        const outlines = Object.values(outlineShares(source(anchor + OUTLINE_LEAD)));
        const extra =
          meshes(places) -
          meshes(country) +
          (shore || pavement ? 1 : 0) +
          (shore ? 1 : 0) +
          (pools ? 1 : 0) +
          outlines.filter((share) => share > 0).length -
          1;
        if (extra > worst.extra) worst = { extra, seed, anchor };
      }
    }
    console.info(
      `the places’ worst: +${worst.extra} draw calls, seed ${worst.seed} at ${worst.anchor} m`,
    );
    expect(worst.extra, `seed ${worst.seed} at ${worst.anchor} m`).toBeLessThanOrEqual(LIMIT);
    expect(worst.extra).toBeGreaterThan(5);
  }, 60_000);
});
