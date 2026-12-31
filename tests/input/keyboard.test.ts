import { describe, expect, it, vi } from 'vitest';
import { STEER_MAX } from '../../src/core/race';
import { createKeyboard, nextSteer } from '../../src/input/keyboard';

/** Steering after each of `ticks` calls holding the given sides, starting from `start`. */
function hold(start: number, ticks: number, left: boolean, right: boolean): number[] {
  const values: number[] = [];
  let steer = start;
  for (let i = 0; i < ticks; i++) {
    steer = nextSteer(steer, left, right);
    values.push(steer);
  }
  return values;
}

describe('nextSteer', () => {
  it('reaches full right in 15 calls (within 30 ticks) and stays there', () => {
    const values = hold(0, 40, false, true);
    expect(STEER_MAX).toBe(15);
    expect(values.slice(0, 15)).toEqual(Array.from({ length: 15 }, (_, i) => i + 1));
    expect(values.slice(14).every((v) => v === 15)).toBe(true);
  });

  it('reaches full left in 15 calls and stays there', () => {
    const values = hold(0, 40, true, false);
    expect(values.slice(0, 15)).toEqual(Array.from({ length: 15 }, (_, i) => -(i + 1)));
    expect(values.slice(14).every((v) => v === -15)).toBe(true);
  });

  it('gives 0 at once on release', () => {
    expect(nextSteer(15, false, false)).toBe(0);
    expect(nextSteer(-7, false, false)).toBe(0);
  });

  it('restarts at ±1 when the side switches', () => {
    expect(nextSteer(15, true, false)).toBe(-1);
    expect(nextSteer(-15, false, true)).toBe(1);
    expect(nextSteer(-3, false, true)).toBe(1);
  });

  it('gives 0 when both sides are held', () => {
    expect(nextSteer(0, true, true)).toBe(0);
    expect(nextSteer(10, true, true)).toBe(0);
    expect(nextSteer(-10, true, true)).toBe(0);
  });
});

describe('a key held through a pause (spec 017 FR-003)', () => {
  /** A window that only keeps the keyboard's listeners. */
  function page(racing: () => boolean = () => true) {
    const listeners = new Map<string, (event: unknown) => void>();
    const on = {
      addEventListener: (type: string, listener: (event: unknown) => void) =>
        void listeners.set(type, listener),
      removeEventListener: () => undefined,
    };
    const keyboard = createKeyboard(
      {
        ...on,
        document: { ...on, visibilityState: 'visible' },
      } as unknown as Window,
      racing,
    );
    const prevented: string[] = [];
    const key = (type: string, code: string, repeat = false) =>
      listeners.get(type)?.({
        code,
        repeat,
        target: null,
        preventDefault: () => void prevented.push(code),
      });
    return { keyboard, key, prevented };
  }

  it('US1-3: neither steers nor brakes, repeating too, until it is pressed anew', () => {
    vi.stubGlobal('HTMLInputElement', class {});
    vi.stubGlobal('HTMLTextAreaElement', class {});
    const { keyboard, key } = page();
    key('keydown', 'ArrowRight');
    key('keydown', 'ArrowDown');
    key('keydown', 'ArrowRight', true);
    expect(keyboard.command()).toEqual({ steer: 1, brake: true, held: true });
    expect(keyboard.command()).toEqual({ steer: 2, brake: true, held: true });
    // Pressed on the pause screen and still held when the race goes on.
    key('keydown', 'KeyS');
    keyboard.release();
    for (const code of ['ArrowRight', 'ArrowDown', 'KeyS']) key('keydown', code, true);
    expect(keyboard.command()).toEqual({ steer: 0, brake: false });
    key('keyup', 'ArrowRight');
    key('keydown', 'ArrowRight');
    key('keydown', 'ArrowRight', true);
    expect(keyboard.command()).toEqual({ steer: 1, brake: false, held: true });
    key('keydown', 'KeyS', true);
    expect(keyboard.command()).toEqual({ steer: 2, brake: false, held: true });
    vi.unstubAllGlobals();
  });

  it('spec 033: Space is one nitro press, its repeats nothing, and only while racing', () => {
    vi.stubGlobal('HTMLInputElement', class {});
    vi.stubGlobal('HTMLTextAreaElement', class {});
    let racing = true;
    const { keyboard, key, prevented } = page(() => racing);
    key('keydown', 'Space');
    key('keydown', 'Space', true);
    expect(keyboard.command()).toEqual({ steer: 0, brake: false, nitro: true, held: true });
    key('keydown', 'Space', true);
    expect(keyboard.command()).toEqual({ steer: 0, brake: false, held: true });
    expect(prevented).toContain('Space');
    // A press dropped by the resume never comes back.
    key('keyup', 'Space');
    key('keydown', 'Space');
    keyboard.release();
    expect(keyboard.command()).toEqual({ steer: 0, brake: false });
    // Off the race (a menu, the online race menu), Space is the page's.
    racing = false;
    prevented.length = 0;
    key('keydown', 'Space');
    expect(keyboard.command()).toEqual({ steer: 0, brake: false });
    expect(prevented).not.toContain('Space');
    vi.unstubAllGlobals();
  });

  it('spec 047: a steering, brake or nitro key held is a command, also giving steer 0', () => {
    vi.stubGlobal('HTMLInputElement', class {});
    vi.stubGlobal('HTMLTextAreaElement', class {});
    const { keyboard, key } = page();
    expect(keyboard.command()).toEqual({ steer: 0, brake: false });
    key('keydown', 'ArrowLeft');
    key('keydown', 'ArrowRight');
    expect(keyboard.command()).toEqual({ steer: 0, brake: false, held: true });
    key('keyup', 'ArrowLeft');
    key('keyup', 'ArrowRight');
    expect(keyboard.command()).toEqual({ steer: 0, brake: false });
    key('keydown', 'KeyP');
    key('keydown', 'Escape');
    expect(keyboard.command()).toEqual({ steer: 0, brake: false });
    vi.unstubAllGlobals();
  });
});
