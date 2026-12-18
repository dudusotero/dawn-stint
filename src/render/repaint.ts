/**
 * One paint of a Kenney vehicle in another colour (spec 022 FR-005). The kit's texture is a grid of
 * 16 × 4 cells, one per paint, each a vertical gradient whose rows give a model's lighter and darker
 * surfaces. The cell is filled with the new colour in a copy of the texture, each row as much lighter
 * or darker, in linear light, as the kit's row is against the main one; the kit's file stays as it is.
 */
import { Mesh, MeshStandardMaterial, TextureSource, type Object3D, type Texture } from 'three';
import type { Repaint } from '../assets/manifest';

/** The kit's texture, and a cell of it, in px. */
export const KIT_SIZE = 512;
export const CELL_WIDTH = 32;
export const CELL_HEIGHT = 128;

type Channels = readonly [number, number, number];
const channels = (hex: number): Channels => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
const toLinear = (value: number): number => {
  const v = value / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
const fromLinear = (v: number): number =>
  Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));
const luminance = ([r, g, b]: Channels): number =>
  0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);

/** The cell's rows in the new colour, from the top, as `[r, g, b]` (sRGB, 0 to 255). */
export function repaintRows({ cell, kit, mainRow, color }: Repaint): Channels[] {
  const first = channels(kit[0]);
  const last = channels(kit[1]);
  const kitLight = (row: number): number => {
    const t = row / (CELL_HEIGHT - 1);
    const mix = (i: 0 | 1 | 2) => first[i] + (last[i] - first[i]) * t;
    return luminance([mix(0), mix(1), mix(2)]);
  };
  const main = kitLight(mainRow - cell[1] * CELL_HEIGHT);
  const paint = channels(color);
  return Array.from({ length: CELL_HEIGHT }, (_, row) => {
    const share = kitLight(row) / main;
    const tone = (i: 0 | 1 | 2) => fromLinear(Math.min(1, toLinear(paint[i]) * share));
    return [tone(0), tone(1), tone(2)];
  });
}

function repaintTexture(texture: Texture, repaint: Repaint): Texture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = KIT_SIZE;
  const context = canvas.getContext('2d');
  if (!context) return texture;
  context.drawImage(texture.image as CanvasImageSource, 0, 0, KIT_SIZE, KIT_SIZE);
  const [column, line] = repaint.cell;
  repaintRows(repaint).forEach((tone, row) => {
    context.fillStyle = `rgb(${tone.join(' ')})`;
    context.fillRect(column * CELL_WIDTH, line * CELL_HEIGHT + row, CELL_WIDTH, 1);
  });
  const copy = texture.clone();
  copy.source = new TextureSource(canvas);
  copy.needsUpdate = true;
  texture.dispose();
  return copy;
}

/** Draws `model` with its paint in another colour, before its first draw; nothing without `repaint`. */
export function repaintModel(model: Object3D, repaint: Repaint | undefined): void {
  if (!repaint) return;
  const done = new Set<MeshStandardMaterial>();
  model.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    const { material } = node;
    if (!(material instanceof MeshStandardMaterial) || !material.map || done.has(material)) return;
    done.add(material);
    material.map = repaintTexture(material.map, repaint);
  });
}
