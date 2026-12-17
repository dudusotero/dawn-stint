import { describe, expect, it } from 'vitest';
import {
  createMenuInput,
  translate,
  type MenuEventLike,
  type MenuInputTarget,
} from '../../src/input/menu-input';
import type { MenuInput } from '../../src/ui/screens';

/** A window with just the listener bookkeeping the adapter uses; events are plain objects. */
function fakeWindow() {
  const listeners = new Map<string, Set<(event: unknown) => void>>();
  const add = (type: string, listener: (event: unknown) => void): void => {
    if (!listeners.has(type)) listeners.set(type, new Set());
    listeners.get(type)?.add(listener);
  };
  const remove = (type: string, listener: (event: unknown) => void): void => {
    listeners.get(type)?.delete(listener);
  };
  const document = {
    visibilityState: 'visible',
    addEventListener: add,
    removeEventListener: remove,
  };
  const fire = (event: MenuEventLike): void => {
    const full = { preventDefault: () => undefined, ...event };
    for (const listener of listeners.get(event.type) ?? []) listener(full);
  };
  const target = { addEventListener: add, removeEventListener: remove, document };
  return { target: target as unknown as MenuInputTarget, fire };
}

function adapter() {
  const { target, fire } = fakeWindow();
  const inputs: MenuInput[] = [];
  createMenuInput(target, {
    onInput: (input) => inputs.push(input),
    buttonAt: () => 'start',
    menuOnTop: () => true,
    onActivate: () => undefined,
  });
  return { fire, inputs };
}

describe('translate', () => {
  it('gives null for click and every event the menu does not use', () => {
    for (const type of ['click', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'wheel']) {
      expect(translate({ type, pointerId: 1, pointerType: 'touch' }), type).toBeNull();
    }
  });

  it('passes the repeat flag of a key through', () => {
    expect(translate({ type: 'keydown', code: 'Enter', repeat: true })).toEqual({
      kind: 'key',
      phase: 'down',
      code: 'Enter',
      repeat: true,
    });
    expect(translate({ type: 'keyup', code: 'Enter', repeat: false })).toEqual({
      kind: 'key',
      phase: 'up',
      code: 'Enter',
      repeat: false,
    });
  });

  it('maps pointer phases and types, hit-testing the position', () => {
    const buttonAt = (x: number, y: number) => (x === 10 && y === 20 ? 'play' : null);
    const cases: [string, string, string][] = [
      ['pointerdown', 'mouse', 'mouse'],
      ['pointermove', 'touch', 'touch'],
      ['pointerup', 'pen', 'pen'],
      ['pointerdown', '', 'mouse'],
    ];
    for (const [type, given, expected] of cases) {
      const input = translate(
        { type, pointerId: 3, pointerType: given, button: 0, clientX: 10, clientY: 20 },
        buttonAt,
      );
      expect(input).toEqual({
        kind: 'pointer',
        phase: type.slice('pointer'.length),
        pointerId: 3,
        pointerType: expected,
        button: 'play',
      });
    }
    expect(translate({ type: 'pointercancel', pointerId: 3, pointerType: 'touch' })).toEqual({
      kind: 'pointer',
      phase: 'cancel',
      pointerId: 3,
      pointerType: 'touch',
      button: null,
    });
  });

  it('ignores the down and up of a non-primary mouse button (PR #31 review note)', () => {
    for (const type of ['pointerdown', 'pointerup']) {
      for (const button of [1, 2]) {
        expect(translate({ type, pointerId: 1, pointerType: 'mouse', button }), type).toBeNull();
      }
    }
    const { fire, inputs } = adapter();
    fire({ type: 'pointerdown', pointerId: 1, pointerType: 'mouse', button: 2 });
    fire({ type: 'pointerup', pointerId: 1, pointerType: 'mouse', button: 2 });
    expect(inputs).toEqual([]);
  });
});

describe('createMenuInput', () => {
  it('sends keyups for the keys held when the window blurs or Command is released (PR #31 review note)', () => {
    const blurred = adapter();
    blurred.fire({ type: 'keydown', code: 'Enter' });
    blurred.fire({ type: 'keydown', code: 'KeyA' });
    blurred.fire({ type: 'keyup', code: 'KeyA' });
    blurred.inputs.length = 0;
    blurred.fire({ type: 'blur' });
    expect(blurred.inputs).toEqual([{ kind: 'key', phase: 'up', code: 'Enter', repeat: false }]);
    blurred.fire({ type: 'blur' });
    expect(blurred.inputs).toHaveLength(1);

    const chord = adapter();
    chord.fire({ type: 'keydown', code: 'MetaLeft' });
    chord.fire({ type: 'keydown', code: 'Enter' });
    chord.inputs.length = 0;
    chord.fire({ type: 'keyup', code: 'MetaLeft' });
    expect(chord.inputs).toEqual([
      { kind: 'key', phase: 'up', code: 'MetaLeft', repeat: false },
      { kind: 'key', phase: 'up', code: 'Enter', repeat: false },
    ]);
  });
});
