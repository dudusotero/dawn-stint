import { describe, expect, it } from 'vitest';
import { ROAD_LAYOUT, laneCentre, startCarPlace } from '../../src/core/road';

describe('road layout', () => {
  it('has 3 lanes', () => {
    expect(ROAD_LAYOUT.laneCount).toBe(3);
  });

  it('puts the car on the centre of the middle lane', () => {
    const car = startCarPlace(ROAD_LAYOUT);
    expect(car.lane).toBe(1);
    expect(car.x).toBe(0);
    expect(car.x).toBe(laneCentre(ROAD_LAYOUT, 1));
    expect(car.z).toBe(0);
  });

  it('makes the car narrower than its lane, with room on both sides', () => {
    const car = startCarPlace(ROAD_LAYOUT);
    const laneLeft = laneCentre(ROAD_LAYOUT, car.lane) + ROAD_LAYOUT.laneWidth / 2;
    const laneRight = laneCentre(ROAD_LAYOUT, car.lane) - ROAD_LAYOUT.laneWidth / 2;
    expect(car.width).toBeLessThan(ROAD_LAYOUT.laneWidth);
    expect(car.x + car.width / 2).toBeLessThan(laneLeft);
    expect(car.x - car.width / 2).toBeGreaterThan(laneRight);
  });

  it('puts the barriers beyond the outer lane edge plus the shoulder', () => {
    const outerEdge = (ROAD_LAYOUT.laneCount * ROAD_LAYOUT.laneWidth) / 2;
    expect(ROAD_LAYOUT.barrierOffset).toBeGreaterThan(outerEdge + ROAD_LAYOUT.shoulderWidth);
    expect(ROAD_LAYOUT.barrierOffset).toBe(8);
  });

  it('is plain data that survives JSON', () => {
    expect(JSON.parse(JSON.stringify(ROAD_LAYOUT))).toEqual(ROAD_LAYOUT);
    const car = startCarPlace(ROAD_LAYOUT);
    expect(JSON.parse(JSON.stringify(car))).toEqual(car);
  });
});
