import {
  DirectionalLight,
  HemisphereLight,
  PCFShadowMap,
  PerspectiveCamera,
  Scene,
  Vector3,
  WebGLRenderer,
  type Object3D,
} from 'three';
import type { CarPlace } from '../core/road';
import type { CentreLineSamples } from '../core/road-path';
import type { PlacedSceneryItem as SceneryItem } from '../core/scenery';
import type {
  CameraSnapshot,
  RendererSnapshot,
  ViewSnapshot,
  ViewportSnapshot,
} from '../debug/api';
import { createBackdrop } from './backdrop';
import { createBendUniforms } from './bend';
import { loadCar } from './car';
import { bendPoint, FAR, frameFor, NEAR, type Frame, type Vec3 } from './framing';
import { createProps, PROP_ROWS } from './props';
import { createRoadMesh, ROAD_END_Z, ROAD_START_Z } from './road-mesh';
import { ROAD_LAYOUT } from '../core/road';

/** The sky before sunrise. Keep in sync with the page background in src/style.css. */
export const SKY_COLOR = 0x1d2550;
/** The device pixel ratio is capped here, so a phone does not draw 9 pixels per CSS pixel. */
export const PIXEL_RATIO_CAP = 2;
/** The car model's height, in metres, for the measured car box. */
export const CAR_HEIGHT = 1.65;

/** The sunrise light: about 20° above the ground, ahead of the camera and to its right. */
const SUN_ELEVATION_DEG = 20;
const SUN_AZIMUTH_DEG = 35;
const SUN_DISTANCE = 40;
const SUN_COLOR = 0xffd2a0;
const SUN_INTENSITY = 2.6;
/** Half the side of the square the shadow map covers around the car, in metres. */
const SHADOW_HALF_SIZE = 8;
const SHADOW_MAP_SIZE = 1024;
const SKY_TINT = 0xb9c2f0;
const GROUND_TINT = 0x4a4038;
const HEMISPHERE_INTENSITY = 1.6;

export interface StageOptions {
  /** The core's car place and scenery, drawn as they are. */
  readonly car: CarPlace;
  readonly scenery: readonly SceneryItem[];
}

export interface Stage {
  /** Fits the camera, the backdrop and the render size to the canvas, then draws once. */
  resize(): void;
  /** True once the car model is loaded and drawn. */
  isReady(): boolean;
  /** The camera's values for the current size (a fresh object). */
  camera(): CameraSnapshot;
  /** Measured screen positions for the current size (a fresh object). */
  view(): ViewSnapshot;
  /** Viewport size and memory counts (fresh objects). */
  info(): { viewport: ViewportSnapshot; renderer: RendererSnapshot };
}

const DEG = Math.PI / 180;

/**
 * The 3D stage: the renderer on the page's canvas, the screen-space backdrop (sky, sun, mountains)
 * and the race scene (road, props, car) under a fixed sunrise light, seen by the camera of
 * `frameFor`. It draws on demand only: at once, when the car arrives and on every resize. It reads
 * the core's data and decides no rule (constitution III).
 */
export function createStage(canvas: HTMLCanvasElement, options: StageOptions): Stage {
  const renderer = new WebGLRenderer({ canvas, antialias: true });
  renderer.autoClear = false;
  renderer.setClearColor(SKY_COLOR);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const uniforms = createBendUniforms();
  const backdrop = createBackdrop();
  const scene = new Scene();
  const camera = new PerspectiveCamera(40, 1, NEAR, FAR);

  scene.add(createRoadMesh(uniforms).group);
  // The still scene until T018: a straight road sampled every 2 m over the drawn window, and the
  // placed scenery back as road distance (z) and offset (x).
  const props = createProps(uniforms);
  const straight: CentreLineSamples = { s: [], x: [], z: [], sin: [], cos: [] };
  for (let i = 0; i < PROP_ROWS; i++) {
    const s = ROAD_START_Z + i * 2;
    straight.s.push(s);
    straight.x.push(0);
    straight.z.push(s);
    straight.sin.push(0);
    straight.cos.push(1);
  }
  props.update(
    straight,
    options.scenery.map(({ kind, x, z, scale, quarterTurns }) => ({
      kind,
      s: z,
      offset: x,
      scale,
      quarterTurns,
    })),
  );
  scene.add(props.group);
  scene.add(new HemisphereLight(SKY_TINT, GROUND_TINT, HEMISPHERE_INTENSITY));

  const carAt = new Vector3(options.car.x, 0, options.car.z);
  const sun = new DirectionalLight(SUN_COLOR, SUN_INTENSITY);
  sun.castShadow = true;
  sun.shadow.mapSize.set(SHADOW_MAP_SIZE, SHADOW_MAP_SIZE);
  const shadowCamera = sun.shadow.camera;
  shadowCamera.left = -SHADOW_HALF_SIZE;
  shadowCamera.right = SHADOW_HALF_SIZE;
  shadowCamera.top = SHADOW_HALF_SIZE;
  shadowCamera.bottom = -SHADOW_HALF_SIZE;
  shadowCamera.near = 1;
  shadowCamera.far = SUN_DISTANCE * 2;
  sun.shadow.bias = -0.0005;
  sun.target.position.copy(carAt);
  scene.add(sun, sun.target);

  let frame: Frame = frameFor(1);
  let width = 1;
  let height = 1;
  let sunCentre = { x: 0, y: 0 };
  let car: Object3D | undefined;
  let ready = false;

  function placeSun(heading: Frame['heading']): void {
    // The camera's right on the ground is (−heading.z, heading.x); the sun stands ahead and to the
    // right of the camera's heading, so the car's shadow falls back and to the side on the road.
    const azimuth = SUN_AZIMUTH_DEG * DEG;
    const elevation = SUN_ELEVATION_DEG * DEG;
    const dx = heading.x * Math.cos(azimuth) - heading.z * Math.sin(azimuth);
    const dz = heading.z * Math.cos(azimuth) + heading.x * Math.sin(azimuth);
    const ground = SUN_DISTANCE * Math.cos(elevation);
    sun.position.set(
      carAt.x + dx * ground,
      carAt.y + SUN_DISTANCE * Math.sin(elevation),
      carAt.z + dz * ground,
    );
  }

  function render(): void {
    renderer.clear();
    renderer.render(backdrop.scene, backdrop.camera);
    renderer.clearDepth();
    renderer.render(scene, camera);
  }

  function resize(): void {
    width = Math.max(canvas.clientWidth, 1);
    height = Math.max(canvas.clientHeight, 1);
    const aspect = width / height;
    frame = frameFor(aspect);
    camera.fov = frame.fovDeg;
    camera.aspect = aspect;
    camera.position.set(frame.position.x, frame.position.y, frame.position.z);
    camera.lookAt(frame.target.x, frame.target.y, frame.target.z);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    placeSun(frame.heading);
    sunCentre = backdrop.update(frame.horizonShare, aspect).sun;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, PIXEL_RATIO_CAP));
    renderer.setSize(width, height, false);
    render();
  }

  // One scratch vector for every projection; the view is measured only when asked.
  const scratch = new Vector3();
  function share(point: Vec3): { x: number; y: number } {
    const p = bendPoint(point, frame);
    scratch.set(p.x, p.y, p.z).project(camera);
    return { x: (scratch.x + 1) / 2, y: (1 - scratch.y) / 2 };
  }

  function view(): ViewSnapshot {
    const place = options.car;
    const { heading, horizonDistance } = frame;
    const horizon = share({ x: heading.x * horizonDistance, y: 0, z: heading.z * horizonDistance });

    // The centre-line point whose distance along the heading is the horizon distance.
    const roadFarZ = Math.min(ROAD_END_Z, horizonDistance / heading.z);
    const roadFar = share({ x: 0, y: 0, z: roadFarZ });

    let left = Infinity;
    let top = Infinity;
    let right = -Infinity;
    let bottom = -Infinity;
    for (const dx of [-place.width / 2, place.width / 2]) {
      for (const y of [0, CAR_HEIGHT]) {
        for (const dz of [-place.length / 2, place.length / 2]) {
          const corner = share({ x: place.x + dx, y, z: place.z + dz });
          left = Math.min(left, corner.x);
          right = Math.max(right, corner.x);
          top = Math.min(top, corner.y);
          bottom = Math.max(bottom, corner.y);
        }
      }
    }
    const carCentre = share({ x: place.x, y: CAR_HEIGHT / 2, z: place.z });

    // In CSS pixels, so the aspect is accounted for.
    const back = share({ x: 0, y: 0, z: place.z - 1 });
    const ahead = share({ x: 0, y: 0, z: place.z + 1 });
    const roadAngleDeg =
      Math.atan2(Math.abs((ahead.x - back.x) * width), Math.abs((ahead.y - back.y) * height)) / DEG;

    const offset = ROAD_LAYOUT.barrierOffset;
    return {
      horizonShare: horizon.y,
      horizonDistance,
      roadAhead: ROAD_END_Z,
      farthestScenery: options.scenery.reduce((far, item) => Math.max(far, item.z), -Infinity),
      roadFarShare: roadFar.y,
      carBox: { left, top, right, bottom },
      carCentre,
      roadAngleDeg,
      barrierShares: {
        left: share({ x: offset, y: 0, z: place.z }).x,
        right: share({ x: -offset, y: 0, z: place.z }).x,
      },
      sunCentre: { x: sunCentre.x, y: sunCentre.y },
    };
  }

  function cameraValues(): CameraSnapshot {
    return {
      tiltDeg: frame.tiltDeg,
      rotationDeg: frame.rotationDeg,
      distance: frame.distance,
      fovDeg: frame.fovDeg,
      bendRadius: frame.bendRadius,
    };
  }

  function info(): { viewport: ViewportSnapshot; renderer: RendererSnapshot } {
    const memory = renderer.info.memory;
    return {
      viewport: {
        width,
        height,
        pixelRatio: renderer.getPixelRatio(),
        pixelRatioCap: PIXEL_RATIO_CAP,
      },
      renderer: { geometries: memory.geometries, textures: memory.textures },
    };
  }

  resize();
  loadCar(scene, uniforms).then(
    (loaded) => {
      car = loaded;
      // Until the stage draws poses (T018), the car stands at the core's start place.
      car.position.set(options.car.x, 0, options.car.z);
      render();
      ready = car !== undefined;
    },
    (error: unknown) => {
      // The scene stays without the car; `ready` stays false (spec "Later": a car that never loads).
      console.warn('The car model could not be loaded.', error);
    },
  );

  return { resize, isReady: () => ready, camera: cameraValues, view, info };
}
