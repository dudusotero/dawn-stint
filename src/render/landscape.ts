import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DataTexture,
  DoubleSide,
  DynamicDrawUsage,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  LinearFilter,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  Quaternion,
  RGBAFormat,
  SRGBColorSpace,
  Vector3,
  type Material,
  type Texture,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ASSETS, type VisualKey } from '../assets/manifest';
import type { CentreLineSamples } from '../core/road-path';
import {
  CITY_BLOCKS,
  PLACE_CAPACITY,
  PLACE_KINDS,
  type PlaceItem,
  type PlaceKind,
} from '../core/place-scenery';
import { LANDSCAPE_CAPACITY, LANDSCAPE_KINDS, type LandscapeKind } from '../core/scenery';
import { swatch } from '../assets/palette';
import { applyBend, createGlowUniforms, type BendUniforms } from './bend';
import type { Vec3 } from './framing';
import { LANDSCAPE_SNOW, modelOf, shadowShare, turnOf } from './landscape-fit';
import { LAMP_COLOURS, lampHex } from './lamps';
import { buildPlaceModel } from './place-models';
import { PAINT_ATTRIBUTE } from './place-models/parts';
import type { RoadPoint } from './props';
import { shadowOpacity, vehicleShadow, type ShadowShape } from './vehicle-shadow';

/** A landscape object of the last draw, with where it stands around the floating origin. */
export interface DrawnLandscape {
  readonly item: PlaceItem;
  /** The model's file name, e.g. `tree_oak.glb`. */
  readonly model: string;
  readonly x: number;
  readonly z: number;
  /** Rotation about +Y of its footprint: its `along` runs along (sin yaw, cos yaw). */
  readonly yaw: number;
}

export interface Landscape {
  readonly group: Group;
  /** Places `items` on the centre line's `samples` (relative to the anchor). */
  update(samples: CentreLineSamples, items: readonly PlaceItem[]): void;
  /** Lays the objects' soft shadows for the key light (as `vehicles.shade`); after `update`. */
  shade(direction: Vec3, strength: number, visibility: number): void;
  /** The objects of the last `update` (records reused in place: read them before the next draw). */
  drawn(): readonly DrawnLandscape[];
  /** Reduce effects (spec 010 FR-007): no soft shadows from the next draw on. */
  setShadows(on: boolean): void;
  shadowsOn(): boolean;
  /** The soft shadows' opacity as last drawn (0 while none show). */
  shadowOpacity(): number;
  /** Every object the pools can draw at once (fixed). */
  readonly capacity: number;
  /** The windows' glow (spec 042 FR-009), 0 by day; written by the stage from the night share. */
  setGlow(share: number): void;
  glow(): number;
}

const KEYS: Readonly<Record<LandscapeKind, VisualKey>> = {
  tree: 'scenery.tree',
  rock: 'scenery.rock',
  sign: 'scenery.sign',
  pole: 'scenery.pole',
  fence: 'scenery.fence',
  building: 'scenery.building',
};

/**
 * The city's blocks take one of four wall colours by their `variant` (the owner's decision on issue
 * #171), as their `instanceColor`, on the faces their model marks as walls (`walls`).
 */
const WALLED: ReadonlySet<string> = new Set<string>(CITY_BLOCKS);
const WALL_COLOURS: readonly Color[] = (
  ['city.sand', 'city.brick', 'city.teal', 'city.mustard'] as const
).map((name) => new Color(swatch(name)));

/** Gives every instance a white `instanceColor`, so every landscape mesh shares one program. */
function paintable(mesh: InstancedMesh): void {
  const colours = new Float32Array(mesh.instanceMatrix.count * 3).fill(1);
  mesh.instanceColor = new InstancedBufferAttribute(colours, 3);
  mesh.instanceColor.setUsage(DynamicDrawUsage);
}

/** Height of the soft shadows above the ground: as the vehicles' (over the road's lines). */
const SHADOW_LIFT = 0.05;
const SHADOW_CELLS = 4;

interface Model {
  readonly kind: LandscapeKind | PlaceKind;
  readonly file: string;
  readonly mesh: InstancedMesh;
  used: number;
}

function setOf(kind: LandscapeKind): { urls: readonly string[]; alongAxis: 'x' | 'z' } {
  const source = ASSETS[KEYS[kind]];
  if (source.kind !== 'gltf-set') throw new Error(`${KEYS[kind]} must be a glTF set`);
  return { urls: source.urls, alongAxis: source.alongAxis ?? 'z' };
}

/** A soft square: opaque in the middle, fading over the outer fifth of each side (as the vehicles'). */
function softSquare(): DataTexture {
  const size = 32;
  const data = new Uint8Array(size * size * 4);
  const fade = (t: number): number => {
    const k = Math.min(1, Math.max(0, Math.min(t, 1 - t) / 0.2));
    return k * k * (3 - 2 * k);
  };
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const value = Math.round(255 * fade((i + 0.5) / size) * fade((j + 0.5) / size));
      data.set([value, value, value, 255], (j * size + i) * 4);
    }
  }
  const texture = new DataTexture(data, size, size, RGBAFormat);
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/** The texels of `texture`'s image, to bake into vertex colours; null when it cannot be read. */
function pixelsOf(
  texture: Texture,
): { data: Uint8ClampedArray; width: number; height: number } | null {
  const image = texture.image as
    (CanvasImageSource & { width: number; height: number }) | undefined;
  if (!image || !image.width || !image.height) return null;
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const context = canvas.getContext('2d');
  if (!context) return null;
  context.drawImage(image, 0, 0);
  return {
    data: context.getImageData(0, 0, image.width, image.height).data,
    width: image.width,
    height: image.height,
  };
}

/**
 * One geometry for a whole model: every mesh's triangles in the model's frame, with the colour of
 * its material (times its colour map's texel at each vertex, so no texture is drawn), turned so the
 * axis along the road is z, and fitted to the unit box standing on y = 0 centred on its footprint.
 */
function bake(scene: Group, alongAxis: 'x' | 'z'): BufferGeometry {
  scene.updateMatrixWorld(true);
  const parts: BufferGeometry[] = [];
  const colour = new Color();
  const texel = new Color();
  const textures = new Set<Texture>();
  scene.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    const source = (node.geometry as BufferGeometry).index
      ? (node.geometry as BufferGeometry).toNonIndexed()
      : (node.geometry as BufferGeometry).clone();
    source.applyMatrix4(node.matrixWorld);
    const material = (
      Array.isArray(node.material) ? node.material[0] : node.material
    ) as Material & {
      color?: Color;
      map?: Texture | null;
    };
    const base = material.color ?? new Color(1, 1, 1);
    const map = material.map ?? null;
    if (map) textures.add(map);
    const pixels = map ? pixelsOf(map) : null;
    const uv = source.getAttribute('uv');
    const count = source.getAttribute('position').count;
    const colours = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      colour.copy(base);
      if (pixels && uv) {
        const u = uv.getX(i) - Math.floor(uv.getX(i));
        const v = uv.getY(i) - Math.floor(uv.getY(i));
        const px = Math.min(pixels.width - 1, Math.floor(u * pixels.width));
        const py = Math.min(pixels.height - 1, Math.floor(v * pixels.height));
        const k = (py * pixels.width + px) * 4;
        texel.setRGB(
          (pixels.data[k] ?? 255) / 255,
          (pixels.data[k + 1] ?? 255) / 255,
          (pixels.data[k + 2] ?? 255) / 255,
          SRGBColorSpace,
        );
        colour.multiply(texel);
      }
      colours.set([colour.r, colour.g, colour.b], i * 3);
    }
    const part = new BufferGeometry();
    part.setAttribute('position', source.getAttribute('position'));
    part.setAttribute('color', new BufferAttribute(colours, 3));
    part.setAttribute(
      PAINT_ATTRIBUTE,
      new BufferAttribute(new Float32Array((colours.length / 3) * 2), 2),
    );
    parts.push(part);
    source.dispose();
  });
  // The colour maps are baked: free them before they are ever uploaded.
  for (const texture of textures) texture.dispose();
  const geometry = mergeGeometries(parts) ?? new BufferGeometry();
  for (const part of parts) part.dispose();
  if (alongAxis === 'x') geometry.rotateY(Math.PI / 2);
  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  if (box) {
    const size = box.getSize(new Vector3());
    geometry.translate(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
    geometry.scale(1 / (size.x || 1), 1 / (size.y || 1), 1 / (size.z || 1));
  }
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * The landscape as drawn (spec 010): every model of the manifest's `scenery.*` keys loaded once and
 * baked into one vertex-coloured geometry, drawn as one `InstancedMesh` per model through one shared
 * bent Lambert material (lit by the key and sky lights like the road, whitened by the snow, faded
 * by the fog). Each object stands on its footprint, fitted per axis to `across` × `height` ×
 * `along`. Every object has a soft shadow on the ground, swept away from the key light as the
 * vehicles' are (`vehicle-shadow.ts`), all in one `InstancedMesh`. Pools are sized to the rules'
 * capacity per kind; a model that fails to load warns once and its objects are not drawn.
 */
export function createLandscape(uniforms: BendUniforms): Landscape {
  const group = new Group();
  group.name = 'landscape';
  const material = new MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const glow = createGlowUniforms(lampHex(LAMP_COLOURS.windowLight));
  applyBend(material, uniforms, { snow: LANDSCAPE_SNOW, glow });
  const models: Record<LandscapeKind | PlaceKind, (Model | null)[]> = {
    tree: [],
    rock: [],
    sign: [],
    pole: [],
    fence: [],
    building: [],
    ...(Object.fromEntries(PLACE_KINDS.map((kind) => [kind, []])) as unknown as Record<
      PlaceKind,
      Model[]
    >),
  };
  // A window holds no more objects than the countryside's capacity, whatever its places.
  const capacity = LANDSCAPE_KINDS.reduce((n, kind) => n + LANDSCAPE_CAPACITY[kind], 0);

  const shadowMaterial = new MeshBasicMaterial({
    color: 0x000000,
    alphaMap: softSquare(),
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: DoubleSide,
    // Flat, so one pass draws the same picture as two (Three.js would draw each face apart).
    forceSinglePass: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  applyBend(shadowMaterial, uniforms, { fog: 'fade' });
  const shadowGeometry = new PlaneGeometry(1, 1, SHADOW_CELLS, SHADOW_CELLS).rotateX(-Math.PI / 2);
  const shadows = new InstancedMesh(shadowGeometry, shadowMaterial, capacity);
  shadows.instanceMatrix.setUsage(DynamicDrawUsage);
  shadows.frustumCulled = false;
  shadows.count = 0;
  shadows.name = 'landscape-shadows';
  group.add(shadows);
  let shadowsOn = true;
  let opacity = 0;

  // The places' models (spec 042) are built in code at load, each variant one instanced mesh
  // through the same material, so no program is compiled when a place first shows.
  for (const kind of PLACE_KINDS) {
    models[kind] = buildPlaceModel(kind).map((geometry, index) => {
      const mesh = new InstancedMesh(geometry, material, PLACE_CAPACITY[kind]);
      paintable(mesh);
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.receiveShadow = true;
      mesh.count = 0;
      mesh.name = `landscape-${kind}-${index}`;
      group.add(mesh);
      return { kind, file: `${kind}-${index}`, mesh, used: 0 };
    });
  }

  const loader = new GLTFLoader();
  for (const kind of LANDSCAPE_KINDS) {
    const { urls, alongAxis } = setOf(kind);
    models[kind] = urls.map(() => null);
    urls.forEach((url, index) => {
      loader
        .loadAsync(`${import.meta.env.BASE_URL}${url}`)
        .then((gltf) => {
          const geometry = bake(gltf.scene, alongAxis);
          gltf.scene.traverse((node) => {
            if (!(node instanceof Mesh)) return;
            node.geometry.dispose();
            const own = Array.isArray(node.material) ? node.material : [node.material];
            for (const m of own as Material[]) m.dispose();
          });
          const mesh = new InstancedMesh(geometry, material, LANDSCAPE_CAPACITY[kind]);
          paintable(mesh);
          mesh.instanceMatrix.setUsage(DynamicDrawUsage);
          mesh.frustumCulled = false;
          mesh.receiveShadow = true;
          mesh.count = 0;
          mesh.name = `landscape-${kind}-${index}`;
          group.add(mesh);
          models[kind][index] = {
            kind,
            file: url.slice(url.lastIndexOf('/') + 1),
            mesh,
            used: 0,
          };
        })
        .catch((error: unknown) => {
          console.warn(`The landscape model ${url} could not be loaded.`, error);
        });
    });
  }

  const drawn: {
    item: PlaceItem;
    model: string;
    x: number;
    z: number;
    yaw: number;
  }[] = [];
  let drawnCount = 0;
  const point: RoadPoint = { x: 0, z: 0, sin: 0, cos: 1 };
  const matrix = new Matrix4();
  const place = new Vector3();
  const turn = new Quaternion();
  const size = new Vector3();
  const up = new Vector3(0, 1, 0);
  const shape: ShadowShape = { cx: 0, cz: 0, firstX: 0, firstZ: 0, secondX: 0, secondZ: 0 };

  /** The centre line at `s`, between the samples or straight on from the last one (buildings). */
  function roadAt(samples: CentreLineSamples, s: number): boolean {
    const count = samples.s.length;
    const first = samples.s[0];
    const last = samples.s[count - 1];
    if (count < 2 || first === undefined || last === undefined || s < first) return false;
    const step = (last - first) / (count - 1);
    const at = Math.min((s - first) / step, count - 1);
    const i = Math.min(Math.floor(at), count - 2);
    const t = at - i;
    const lerp = (values: readonly number[]): number =>
      (values[i] ?? 0) * (1 - t) + (values[i + 1] ?? 0) * t;
    const sine = lerp(samples.sin);
    const cosine = lerp(samples.cos);
    const length = Math.hypot(sine, cosine) || 1;
    point.sin = sine / length;
    point.cos = cosine / length;
    const beyond = s > last ? s - last : 0;
    point.x = lerp(samples.x) + beyond * point.sin;
    point.z = lerp(samples.z) + beyond * point.cos;
    return true;
  }

  function update(samples: CentreLineSamples, items: readonly PlaceItem[]): void {
    drawnCount = 0;
    for (const list of Object.values(models)) for (const model of list) if (model) model.used = 0;
    for (const item of items) {
      // A speed trap's sign has its own mesh (spec 031 FR-001, `trap-sign-mesh.ts`).
      if (item.trapDay !== undefined) continue;
      const list = models[item.kind];
      const model = list[modelOf(item, list.length)];
      if (!model || model.used >= model.mesh.instanceMatrix.count) continue;
      if (!roadAt(samples, item.s)) continue;
      // The road's left normal is (cos, −sin) on the ground (x, z).
      place.set(point.x + item.offset * point.cos, 0, point.z - item.offset * point.sin);
      const yaw = Math.atan2(point.sin, point.cos) + turnOf(item);
      turn.setFromAxisAngle(up, yaw);
      size.set(item.across, item.height, item.along);
      if (WALLED.has(item.kind)) {
        model.mesh.setColorAt(model.used, WALL_COLOURS[item.variant % WALL_COLOURS.length]!);
      }
      model.mesh.setMatrixAt(model.used++, matrix.compose(place, turn, size));
      if (drawnCount === drawn.length) drawn.push({ item, model: '', x: 0, z: 0, yaw: 0 });
      const record = drawn[drawnCount++] as (typeof drawn)[number];
      record.item = item;
      record.model = model.file;
      record.x = place.x;
      record.z = place.z;
      // The footprint's `along` runs along the road whatever the model's turn.
      record.yaw = Math.atan2(point.sin, point.cos);
    }
    for (const list of Object.values(models)) {
      for (const model of list) {
        if (!model) continue;
        model.mesh.count = model.used;
        model.mesh.instanceMatrix.needsUpdate = true;
        if (model.used > 0 && WALLED.has(model.kind) && model.mesh.instanceColor) {
          model.mesh.instanceColor.needsUpdate = true;
        }
      }
    }
  }

  function shade(direction: Vec3, strength: number, visibility: number): void {
    opacity = shadowsOn ? shadowOpacity(strength, direction.y, visibility) : 0;
    shadowMaterial.opacity = opacity;
    if (!shadowsOn) {
      shadows.count = 0;
      return;
    }
    for (let i = 0; i < drawnCount; i++) {
      const d = drawn[i] as (typeof drawn)[number];
      const { along, across, height } = d.item;
      const share = shadowShare(d.item);
      vehicleShadow(d.x, d.z, d.yaw, along * share, across * share, height, direction, shape);
      matrix.set(
        shape.firstX,
        0,
        shape.secondX,
        shape.cx,
        0,
        1,
        0,
        SHADOW_LIFT,
        shape.firstZ,
        0,
        shape.secondZ,
        shape.cz,
        0,
        0,
        0,
        1,
      );
      shadows.setMatrixAt(i, matrix);
    }
    shadows.count = drawnCount;
    shadows.instanceMatrix.needsUpdate = true;
  }

  return {
    group,
    update,
    shade,
    drawn: () => drawn.slice(0, drawnCount),
    setShadows(on) {
      shadowsOn = on;
    },
    shadowsOn: () => shadowsOn,
    shadowOpacity: () => opacity,
    capacity,
    setGlow(share) {
      glow.uGlow.value = share;
    },
    glow: () => glow.uGlow.value,
  };
}
