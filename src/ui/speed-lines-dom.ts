/**
 * The nitro's speed lines as drawn (spec 033 FR-005, plan D13): one 2D canvas over the scene, made
 * at load, under every other part of the interface and letting every pointer through. It draws
 * the streaks `speedLines` (`render/nitro-look.ts`) gives and decides nothing.
 */
import { swatch } from '../assets/palette';
import type { SpeedLine } from '../render/nitro-look';

export interface SpeedLinesDom {
  /** Draws `lines` on a viewport of `width` × `height` CSS px (none clears it). */
  draw(lines: readonly SpeedLine[], width: number, height: number): void;
  /** The lines drawn now. */
  count(): number;
}

const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;

export function createSpeedLinesDom(after: Element): SpeedLinesDom {
  const canvas = document.createElement('canvas');
  canvas.className = 'speed-lines';
  after.after(canvas);
  const context = canvas.getContext('2d');
  let drawn = 0;
  const colour = hex(swatch('paper'));
  return {
    draw(lines, width, height) {
      if (context === null || (lines.length === 0 && drawn === 0)) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.round(width * ratio);
      const h = Math.round(height * ratio);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, width, height);
      context.strokeStyle = colour;
      context.lineWidth = 2;
      context.lineCap = 'round';
      for (const line of lines) {
        context.globalAlpha = line.opacity;
        context.beginPath();
        context.moveTo(line.x1, line.y1);
        context.lineTo(line.x2, line.y2);
        context.stroke();
      }
      context.globalAlpha = 1;
      drawn = lines.length;
    },
    count: () => drawn,
  };
}
