/**
 * What is seen of a vehicle from straight above, read from its files with no renderer (spec 022
 * FR-005, plan D3): the model's triangles and its palette texture, rasterised nearest surface first.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { inflateSync } from 'node:zlib';
import type { Repaint } from '../../src/assets/manifest';
import { CELL_HEIGHT, CELL_WIDTH, repaintRows } from '../../src/render/repaint';

export type Rgb = readonly [number, number, number];
type Vec = readonly number[];

interface Gltf {
  accessors: {
    bufferView: number;
    byteOffset?: number;
    componentType: number;
    count: number;
    type: string;
  }[];
  bufferViews: { byteOffset?: number; byteLength: number; byteStride?: number }[];
  images: { uri?: string; bufferView?: number }[];
  nodes: { mesh?: number; translation?: number[] }[];
  meshes: { primitives: { attributes: Record<string, number>; indices?: number }[] }[];
}

/** An 8-bit PNG, with a palette or with red, green, blue and alpha. */
function readPng(file: Uint8Array) {
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  const parts: Uint8Array[] = [];
  let width = 0;
  let height = 0;
  let channels = 4;
  let palette: Uint8Array | null = null;
  for (let at = 8; at < file.length; at += 12 + view.getUint32(at)) {
    const data = file.subarray(at + 8, at + 8 + view.getUint32(at));
    const type = String.fromCharCode(...file.subarray(at + 4, at + 8));
    if (type === 'IHDR') {
      width = view.getUint32(at + 8);
      height = view.getUint32(at + 12);
      if (data[8] !== 8 || (data[9] !== 3 && data[9] !== 6)) throw new Error('unexpected PNG');
      channels = data[9] === 3 ? 1 : 4;
    } else if (type === 'PLTE') palette = data;
    else if (type === 'IDAT') parts.push(data);
    else if (type === 'IEND') break;
  }
  const raw = inflateSync(Buffer.concat(parts));
  const line = width * channels;
  const out = new Uint8Array(line * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (line + 1)]!;
    for (let x = 0; x < line; x++) {
      const a = x >= channels ? out[y * line + x - channels]! : 0;
      const b = y > 0 ? out[(y - 1) * line + x]! : 0;
      const c = x >= channels && y > 0 ? out[(y - 1) * line + x - channels]! : 0;
      const p = a + b - c;
      const [pa, pb, pc] = [Math.abs(p - a), Math.abs(p - b), Math.abs(p - c)];
      const paeth = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      out[y * line + x] = raw[y * (line + 1) + 1 + x]! + [0, a, b, (a + b) >> 1, paeth][filter]!;
    }
  }
  const at = (x: number, y: number): Rgb => {
    const i = y * line + x * channels;
    const [from, j] = palette ? [palette, out[i]! * 3] : [out, i];
    return [from[j]!, from[j + 1]!, from[j + 2]!];
  };
  return { width, height, at };
}

function readModel(url: string) {
  const path = join('public', url);
  const file = readFileSync(path);
  const jsonLength = file.readUInt32LE(12);
  const gltf = JSON.parse(file.toString('utf8', 20, 20 + jsonLength)) as Gltf;
  const bin = file.subarray(28 + jsonLength);
  const read = (index: number): number[][] => {
    const { bufferView, byteOffset = 0, componentType, count, type } = gltf.accessors[index]!;
    const view = gltf.bufferViews[bufferView]!;
    const size = { SCALAR: 1, VEC2: 2, VEC3: 3 }[type]!;
    const bytes = { 5121: 1, 5123: 2, 5125: 4, 5126: 4 }[componentType]!;
    const start = (view.byteOffset ?? 0) + byteOffset;
    const value = (at: number): number => {
      if (componentType === 5126) return bin.readFloatLE(at);
      return bin.readUIntLE(at, bytes);
    };
    return Array.from({ length: count }, (_, i) =>
      Array.from({ length: size }, (_, k) =>
        value(start + i * (view.byteStride ?? size * bytes) + k * bytes),
      ),
    );
  };
  const { uri, bufferView } = gltf.images[0]!;
  const inside = gltf.bufferViews[bufferView ?? 0]!;
  const image = readPng(
    uri
      ? readFileSync(join(dirname(path), uri))
      : bin.subarray(inside.byteOffset ?? 0, (inside.byteOffset ?? 0) + inside.byteLength),
  );
  const triangles = gltf.nodes.flatMap(({ mesh, translation = [0, 0, 0] }) =>
    (mesh === undefined ? [] : gltf.meshes[mesh]!.primitives).flatMap((primitive) => {
      const points = read(primitive.attributes['POSITION']!).map((p) =>
        p.map((v, k) => v + translation[k]!),
      );
      const uvs = read(primitive.attributes['TEXCOORD_0']!);
      const indices =
        primitive.indices === undefined
          ? points.map((_, i) => i)
          : read(primitive.indices).map(([i]) => i!);
      return Array.from({ length: indices.length / 3 }, (_, t) => {
        const corners = indices.slice(3 * t, 3 * t + 3);
        return { points: corners.map((i) => points[i]!), uvs: corners.map((i) => uvs[i]!) };
      });
    }),
  );
  return { triangles, image };
}

/** The model's box, in its own units: the least and the greatest x, y and z. */
export function boxOf(url: string): { min: Vec; max: Vec } {
  const points = readModel(url).triangles.flatMap((t) => t.points);
  const edge = (of: (...values: number[]) => number) =>
    [0, 1, 2].map((k) => points.reduce((v, p) => of(v, p[k]!), points[0]![k]!));
  return { min: edge(Math.min), max: edge(Math.max) };
}

/** Samples per unit of the model. */
const FINE = 100;

/** The colours seen from straight above, each with its share, the greatest first. */
export function seenFromAbove(url: string, repaint?: Repaint): { color: Rgb; share: number }[] {
  const { triangles, image } = readModel(url);
  const { min, max } = boxOf(url);
  const width = Math.ceil((max[0]! - min[0]!) * FINE);
  const height = Math.ceil((max[2]! - min[2]!) * FINE);
  const top = new Float64Array(width * height).fill(-Infinity);
  const seen = new Array<string | undefined>(width * height).fill(undefined);
  const rows = repaint && repaintRows(repaint);
  const colorAt = (u: number, v: number): Rgb => {
    const x = Math.min(image.width - 1, Math.max(0, Math.floor(u * image.width)));
    const y = Math.min(image.height - 1, Math.max(0, Math.floor(v * image.height)));
    const [column, row] = [Math.floor(x / CELL_WIDTH), Math.floor(y / CELL_HEIGHT)];
    const inCell = column === repaint?.cell[0] && row === repaint.cell[1];
    return inCell && rows ? rows[y - row * CELL_HEIGHT]! : image.at(x, y);
  };
  for (const { points, uvs } of triangles) {
    const [a, b, c] = points.map((p) => [(p[0]! - min[0]!) * FINE, (p[2]! - min[2]!) * FINE]);
    const [ax, az, bx, bz, cx, cz] = [a![0]!, a![1]!, b![0]!, b![1]!, c![0]!, c![1]!];
    const area = (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
    if (Math.abs(area) < 1e-9) continue;
    const from = (...v: number[]) => Math.max(0, Math.floor(Math.min(...v)));
    for (let z = from(az, bz, cz); z <= Math.min(height - 1, Math.max(az, bz, cz)); z++)
      for (let x = from(ax, bx, cx); x <= Math.min(width - 1, Math.max(ax, bx, cx)); x++) {
        const [px, pz] = [x + 0.5 - ax, z + 0.5 - az];
        const w1 = (px * (cz - az) - pz * (cx - ax)) / area;
        const w2 = ((bx - ax) * pz - (bz - az) * px) / area;
        const w0 = 1 - w1 - w2;
        if (Math.min(w0, w1, w2) < -1e-6) continue;
        const mix = (of: Vec[], k: number) => w0 * of[0]![k]! + w1 * of[1]![k]! + w2 * of[2]![k]!;
        const y = mix(points, 1);
        const cell = z * width + x;
        if (y <= top[cell]!) continue;
        top[cell] = y;
        seen[cell] = colorAt(mix(uvs, 0), mix(uvs, 1)).join();
      }
  }
  const counts = new Map<string, number>();
  let all = 0;
  for (const color of seen) {
    if (color === undefined) continue;
    counts.set(color, (counts.get(color) ?? 0) + 1);
    all += 1;
  }
  return [...counts]
    .map(([color, n]) => ({
      color: color.split(',').map(Number) as unknown as Rgb,
      share: n / all,
    }))
    .sort((a, b) => b.share - a.share);
}

export const rgb = (hex: number): Rgb => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];

function lab(color: Rgb): Vec {
  const [r, g, b] = color.map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : ((24389 / 27) * t + 16) / 116);
  const x = f((0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047);
  const y = f(0.2126729 * r + 0.7151522 * g + 0.072175 * b);
  const z = f((0.0193339 * r + 0.119192 * g + 0.9503041 * b) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

/** The difference of two colours in CIELAB, the 1976 formula. */
export function difference(a: Rgb, b: Rgb): number {
  const [p, q] = [lab(a), lab(b)];
  return Math.hypot(...p.map((v, k) => v - q[k]!));
}
