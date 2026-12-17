/**
 * Fingerprints of the first day's road and traffic, compared with those captured from `main`
 * before spec 011 (`fixtures/day-one-main.json`), so day 1 is proved bit-identical (SC-001).
 */
import { createRoadPath, ensureRoad } from '../../src/core/road-path';
import { trafficBetween, trafficPlan } from '../../src/core/traffic';

/** FNV-1a over a string, as 8 hex digits. */
function fnv(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

/** Every segment that starts before 7 200 m, every number in full. */
export function roadFingerprint(seed: number): string {
  const path = createRoadPath(seed);
  ensureRoad(path, 7200);
  const parts: string[] = [];
  for (const seg of path.segments) {
    if (seg.start >= 7200) break;
    parts.push(
      [
        seg.kind,
        seg.start,
        seg.length,
        seg.headingStart,
        seg.headingEnd,
        seg.side,
        seg.peakCurvature,
      ].join(','),
    );
  }
  return `${parts.length}:${fnv(parts.join(';'))}`;
}

/**
 * Every vehicle a point at 40 m/s from the start meets before 179 s, at every 600th tick of day 1:
 * id, kind, lane and place in full.
 */
export function trafficFingerprint(seed: number): string {
  const plan = trafficPlan(seed);
  const parts: string[] = [];
  for (let tick = 0; tick <= 10800; tick += 600) {
    for (const v of trafficBetween(plan, tick, -100, 9300)) {
      const place0 = v.place - (v.speed * tick) / 60;
      if (place0 / (40 - v.speed) >= 179) continue;
      parts.push([tick, v.id, v.kind, v.lane, v.place].join(','));
    }
  }
  return `${parts.length}:${fnv(parts.join(';'))}`;
}
