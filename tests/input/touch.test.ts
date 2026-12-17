import { describe, expect, it } from 'vitest';
import { createRace, stepRace, type InputCommand, type RaceState } from '../../src/core/race';
import { createRoadPath } from '../../src/core/road-path';
import {
  NO_TOUCH,
  knobAt,
  mergeCommands,
  reduceTouch,
  relayoutTouch,
  touchCommand,
  type TouchEventLike,
  type TouchState,
} from '../../src/input/touch';
import { plainArea } from '../../src/ui/touch-layout';

const area = plainArea(390, 844, 0.175 * 844, 'left');
// The brake button: x 16 to 104, y 740 to 828.
const BRAKE = { x: 60, y: 780 };

function run(events: TouchEventLike[], start: TouchState = NO_TOUCH): TouchState {
  return events.reduce((state, event) => reduceTouch(state, event, area), start);
}
const down = (pointerId: number, x: number, y: number): TouchEventLike => ({
  phase: 'down',
  pointerId,
  x,
  y,
});
const move = (pointerId: number, x: number, y: number): TouchEventLike => ({
  phase: 'move',
  pointerId,
  x,
  y,
});
const up = (pointerId: number): TouchEventLike => ({ phase: 'up', pointerId, x: 0, y: 0 });
const cancel = (pointerId: number): TouchEventLike => ({ phase: 'cancel', pointerId, x: 0, y: 0 });

describe('the joystick', () => {
  it('appears under a finger on the right half and steers with the horizontal distance only', () => {
    let state = run([down(1, 290, 500)]);
    expect(state.joystick).toMatchObject({ centreX: 290, centreY: 500 });
    expect(touchCommand(state)).toEqual({ steer: 0, brake: false });
    state = run([move(1, 290 + 44, 500)], state);
    expect(touchCommand(state).steer).toBe(11);
    state = run([move(1, 290 - 80, 560)], state);
    expect(touchCommand(state).steer).toBe(-15);
    expect(knobAt(state.joystick!)).toEqual({ x: 290 - 56, y: 500 });
    state = run([move(1, 290, 440)], state);
    expect(touchCommand(state).steer).toBe(0);
  });

  it('is gone when its finger lifts or is cancelled', () => {
    for (const end of [up(1), cancel(1)]) {
      const state = run([down(1, 290, 500), move(1, 340, 500), end]);
      expect(state.joystick).toBeNull();
      expect(touchCommand(state)).toEqual({ steer: null, brake: false });
    }
  });

  it('keeps steering when its finger slides into the other half or over the brake, never braking', () => {
    const state = run([down(1, 290, 500), move(1, 100, 500), move(1, BRAKE.x, BRAKE.y)]);
    expect(touchCommand(state)).toEqual({ steer: -15, brake: false });
  });

  it('ignores a second finger on its half while the first holds it', () => {
    const first = run([down(1, 290, 500)]);
    const state = run([down(2, 350, 600), move(2, 200, 600)], first);
    expect(state.joystick).toEqual(first.joystick);
  });

  it('does not appear on the brake half outside the button', () => {
    expect(run([down(1, 150, 500)])).toEqual(NO_TOUCH);
  });
});

describe('the brake button', () => {
  it('brakes while its finger is down, also after it slips off, until it lifts', () => {
    let state = run([down(1, BRAKE.x, BRAKE.y)]);
    expect(touchCommand(state)).toEqual({ steer: null, brake: true });
    state = run([move(1, 200, 600)], state);
    expect(touchCommand(state).brake).toBe(true);
    state = run([up(1)], state);
    expect(touchCommand(state).brake).toBe(false);
  });

  it('works with the joystick at the same time, one finger each', () => {
    const state = run([down(1, BRAKE.x, BRAKE.y), down(2, 290, 500), move(2, 346, 500)]);
    expect(touchCommand(state)).toEqual({ steer: 15, brake: true });
    expect(touchCommand(run([up(2)], state))).toEqual({ steer: null, brake: true });
    expect(touchCommand(run([cancel(1)], state))).toEqual({ steer: 15, brake: false });
  });
});

describe('relayoutTouch', () => {
  const held = run([down(1, 290, 500), down(2, BRAKE.x, BRAKE.y)]);

  it('drops the joystick when the screen turns and keeps the brake', () => {
    const state = relayoutTouch(held, area, true);
    expect(state.joystick).toBeNull();
    expect(state.brake).toEqual(held.brake);
  });

  it('keeps the joystick on other changes, its centre clamped into the new area', () => {
    const shorter = plainArea(390, 520, 0.175 * 520, 'left');
    const state = relayoutTouch(held, shorter, false);
    expect(state.joystick).toMatchObject({ pointerId: 1, centreX: 290, centreY: 520 - 56 });
    expect(relayoutTouch(held, area, false)).toBe(held);
  });
});

describe('mergeCommands', () => {
  it('brakes with either, steers by the joystick while held, else by the keys', () => {
    const keys: InputCommand = { steer: -3, brake: false };
    expect(mergeCommands(keys, { steer: null, brake: false })).toEqual(keys);
    expect(mergeCommands(keys, { steer: 7, brake: false })).toEqual({ steer: 7, brake: false });
    expect(mergeCommands({ steer: 0, brake: true }, { steer: null, brake: false }).brake).toBe(
      true,
    );
    expect(mergeCommands(keys, { steer: 0, brake: true })).toEqual({ steer: 0, brake: true });
  });
});

describe('determinism (SC-006)', () => {
  it('a race stepped live from touches equals the same race replayed from its commands', () => {
    const seed = 3;
    const path = createRoadPath(seed);
    // Events between ticks: a drag right and back, the brake pressed and released.
    const script: Record<number, TouchEventLike[]> = {
      10: [down(1, 290, 500)],
      20: [move(1, 320, 500)],
      40: [move(1, 360, 520)],
      60: [down(2, BRAKE.x, BRAKE.y)],
      90: [move(2, 200, 700), move(1, 250, 480)],
      120: [up(2)],
      150: [cancel(1)],
      170: [down(3, 210, 600), move(3, 150, 610)],
      200: [up(3)],
    };
    const keys: InputCommand = { steer: 0, brake: false };
    let touch: TouchState = NO_TOUCH;
    let live: RaceState = createRace(seed);
    const commands: InputCommand[] = [];
    const states: RaceState[] = [];
    for (let tick = 0; tick < 240; tick++) {
      for (const event of script[tick] ?? []) touch = reduceTouch(touch, event, area);
      const command = mergeCommands(keys, touchCommand(touch));
      expect(Number.isInteger(command.steer)).toBe(true);
      expect(Math.abs(command.steer)).toBeLessThanOrEqual(15);
      expect(typeof command.brake).toBe('boolean');
      commands.push(command);
      live = stepRace(live, command, path);
      states.push(live);
    }
    let replayed: RaceState = createRace(seed);
    commands.forEach((command, tick) => {
      replayed = stepRace(replayed, { steer: command.steer, brake: command.brake }, path);
      expect(replayed).toEqual(states[tick]);
    });
    expect(commands.some((c) => c.brake)).toBe(true);
    expect(commands.some((c) => c.steer !== 0)).toBe(true);
  });
});
