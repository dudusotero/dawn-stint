import { it } from 'vitest';
import { renderCloseStep } from '../src/audio/close-sound';
it('levels', () => {
  for (const step of [0, 2, 4, 7, 9]) {
    const x = renderCloseStep(step);
    let s = 0,
      p = 0;
    const n = Math.round(0.25 * 44100);
    for (let i = 0; i < n; i++) {
      s += x[i]! ** 2;
    }
    for (const v of x) p = Math.max(p, Math.abs(v));
    console.log(step, (10 * Math.log10(s / n)).toFixed(2), 'peak', p.toFixed(3));
  }
});
