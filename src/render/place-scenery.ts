/** Prototype: which of the places' own objects stand beside the road, and where the sea is. */
import { BARRIER_THICKNESS, type LandscapeItem } from '../core/scenery';
import { placeAt, shareOf, type Place } from '../core/places';
import type { RoadLayout } from '../core/road';

export type OwnList =
  | 'coast.palm'
  | 'coast.umbrella'
  | 'coast.kiosk'
  | 'coast.boat'
  | 'coast.house'
  | 'coast.fence'
  | 'desert.cactus'
  | 'desert.low'
  | 'desert.rock'
  | 'desert.pump'
  | 'desert.house'
  | 'desert.fence'
  | 'city.block'
  | 'city.tree'
  | 'city.lamp'
  | 'city.small'
  | 'city.stop'
  | 'city.hedge';

export interface OwnItem extends LandscapeItem {
  readonly own?: {
    readonly list: OwnList;
    readonly pick: number;
    readonly scale: number;
    readonly turn: number | 'road';
  };
}

const SLOT = 12.5;

function hash(seed: number, slot: number, side: number, salt: number): number {
  let h =
    Math.imul(seed >>> 0, 0x9e3779b1) ^
    Math.imul(slot | 0, 0x85ebca6b) ^
    (side > 0 ? 0 : 0x27d4eb2f) ^
    salt;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function placeOfSlot(seed: number, slot: number, side: number): Place {
  const at = placeAt(seed, (slot + 0.5) * SLOT);
  return at.t > 0 && hash(seed, slot, side, 0x3c6ef372) < at.t ? at.to : at.from;
}

/** The shore's offset from the centre line on the right side (positive metres): far when there is no coast. */
export function shoreAt(seed: number, layout: RoadLayout, s: number): number {
  const share = shareOf(placeAt(seed, s), 'coast');
  const near =
    layout.barrierOffset + 8 + 1.2 * Math.sin(s / 31 + (seed % 7)) + 0.5 * Math.sin(s / 11.3);
  const away = 1 - share;
  return near + 105 * away * away + 12 * away;
}

const none = (list: OwnList, pick: number, scale: number, turn: number | 'road') => ({
  list,
  pick,
  scale,
  turn,
});

export function placeObjects(
  seed: number,
  layout: RoadLayout,
  from: number,
  to: number,
  items: readonly LandscapeItem[],
): OwnItem[] {
  const out: OwnItem[] = [];
  const outer = layout.barrierOffset + BARRIER_THICKNESS;
  for (const item of items) {
    if (item.trapDay !== undefined) {
      out.push(item);
      continue;
    }
    const side = item.offset > 0 ? 1 : -1;
    const slot = Math.floor(item.s / SLOT);
    const place = placeOfSlot(seed, slot, side);
    const key = Math.floor(item.s * 16);
    const r = hash(seed, key, side, 0x1f83d9ab);
    const r2 = hash(seed, key, side, 0x5be0cd19);
    const r3 = hash(seed, key, side, 0x2b5ad5);
    const turn = r3 * Math.PI * 2;
    const shore = shoreAt(seed, layout, item.s);
    const beach = side < 0 && shore < layout.barrierOffset + 40;
    const own = (
      list: OwnList,
      scale: number,
      how: number | 'road',
      offset = item.offset,
    ): void => {
      out.push({ ...item, offset, own: none(list, Math.floor(r2 * 1000), scale, how) });
    };
    if (beach || place === 'coast') {
      if (side < 0 && beach) {
        const inside = shore - 1.7;
        if (item.kind === 'tree') {
          const low = Math.max(outer + 2.7, shore - 10.5);
          const offset = -(low + (inside - low) * r);
          if (r2 < 0.42)
            own('coast.palm', 0.85 + r3 * 0.3, turn, -(low + (inside - low) * 0.55 * r));
          else if (r2 < 0.92) own('coast.umbrella', 1, turn, offset);
          else own('coast.kiosk', 0.9, 'road', -(low + 0.5));
        } else if (item.kind === 'rock') {
          if (r < 0.34) own('coast.boat', 0.8 + r3 * 0.35, turn, -(shore + 7 + r2 * 16));
          else if (r < 0.62) {
            const low = Math.max(outer + 2.6, shore - 10.5);
            own('coast.umbrella', 1, turn, -(low + r2 * (inside - low)));
          }
        } else if (item.kind === 'building') own('coast.boat', 1.25, turn, -(shore + 24 + r2 * 26));
        else if (item.kind === 'fence') own('coast.fence', 1, 'road');
        else if (item.kind === 'sign') out.push(item);
        continue;
      }
      if (item.kind === 'tree' && r < 0.72) own('coast.palm', 0.85 + r3 * 0.35, turn);
      else if (item.kind === 'building') own('coast.house', 0.95, 'road');
      else out.push(item);
      continue;
    }
    if (place === 'desert') {
      if (item.kind === 'tree') {
        if (r < 0.56) own('desert.cactus', 0.8 + r3 * 0.45, turn);
        else if (r < 0.92) own('desert.low', 0.9 + r3 * 0.5, turn);
        else own('desert.pump', 1, 'road');
      } else if (item.kind === 'rock')
        own(r < 0.6 ? 'desert.rock' : 'desert.low', 0.8 + r3 * 0.45, turn);
      else if (item.kind === 'fence') own('desert.fence', 1, 'road');
      else if (item.kind === 'building')
        own(r < 0.4 ? 'desert.house' : 'desert.rock', r < 0.4 ? 1 : 1.55, r < 0.4 ? 'road' : turn);
      else out.push(item);
      continue;
    }
    if (place === 'city') {
      if (item.kind === 'pole') own('city.lamp', 1, 'road');
      else if (item.kind === 'fence')
        own(
          r < 0.45 ? 'city.hedge' : 'city.tree',
          1,
          'road',
          r < 0.45 ? item.offset : side * (outer + 2.4),
        );
      else if (item.kind === 'sign')
        own(r < 0.6 ? 'city.stop' : 'city.small', 1, 'road', side * (outer + 2.2));
      continue;
    }
    out.push(item);
  }
  // The city's blocks: two rows of 12.5 m slots, some of them a square with trees.
  for (let slot = Math.floor(from / SLOT); slot * SLOT < to; slot++) {
    for (const side of [1, -1] as const) {
      if (placeOfSlot(seed, slot, side) !== 'city') continue;
      if (side < 0 && shoreAt(seed, layout, slot * SLOT) < layout.barrierOffset + 40) continue;
      const s = (slot + 0.5) * SLOT;
      for (const row of [0, 1, 2]) {
        const r = hash(seed, slot, side, 0x9b05688c + row * 977);
        const pick = Math.floor(hash(seed, slot, side, 0x510e527f + row * 977) * 1000);
        const base = outer + [4.7, 17, 29.5][row]!;
        if (r < (row === 0 ? 0.2 : 0.3)) {
          for (let i = 0; i < (row === 0 ? 3 : 2); i++) {
            const q = hash(seed, slot * 8 + i, side, 0x1b56c4e9 + row);
            const across = base + 1.4 + q * 5;
            const along = s - 4.2 + i * 4.1;
            out.push({
              kind: 'tree',
              s: along,
              offset: side * across,
              along: 2.1,
              across: 2.1,
              height: 3.5,
              quarterTurns: 0,
              variant: 0,
              own: none(row === 0 && i === 1 ? 'city.small' : 'city.tree', i, 1 + q * 0.2, 'road'),
            });
          }
          continue;
        }
        out.push({
          kind: 'building',
          s,
          offset: side * (base + 4),
          along: 10,
          across: 8,
          height: 6,
          quarterTurns: 0,
          variant: 0,
          own: none('city.block', pick, 0.96 + (r - 0.5) * 0.12, 'road'),
        });
      }
    }
  }
  return out;
}
