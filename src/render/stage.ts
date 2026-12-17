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
import { TICKS_PER_SECOND, TOP_SPEED } from '../core/car';
import { DAY_TICKS } from '../core/day-clock';
import { ROAD_LAYOUT, startCarPlace } from '../core/road';
import {
  headingAt,
  sampleCentreLine,
  type CentreLineSamples,
  type RoadPath,
} from '../core/road-path';
import type { SceneryItem } from '../core/scenery';
import type {
  BodySnapshot,
  CameraSnapshot,
  RendererSnapshot,
  SkySnapshot,
  ViewSnapshot,
  ViewportSnapshot,
} from '../debug/api';
import { createBackdrop } from './backdrop';
import type { BackdropLayout, DiscPlace } from './backdrop-layout';
import { createBendUniforms } from './bend';
import { loadCar } from './car';
import {
  bendPoint,
  FAR,
  frameFor,
  NEAR,
  TITLE_CAMERA,
  titleAimSide,
  type Frame,
  type Vec3,
} from './framing';
import { skyAt, type Rgb, type SkyBody, type SkyState } from './day-sky';
import { createProps, sceneryWindow } from './props';
import { createRoadMesh } from './road-mesh';
import { ROAD_ROWS, ROW_STEP, roadRowsFrom } from './road-window';
import { visibleAhead } from './visible-ahead';

/** The sky before sunrise. Keep in sync with the page background in src/style.css. */
export const SKY_COLOR = 0x1d2550;
/** The device pixel ratio is capped here, so a phone does not draw 9 pixels per CSS pixel. */
export const PIXEL_RATIO_CAP = 2;
/** The car model's height, in metres, for the measured car box. */
export const CAR_HEIGHT = 1.65;

/**
 * Spec 001's sunrise light: about 20° above the ground, ahead of the camera and to its right. The
 * scene keeps it while the sky passes through the day; spec 004 slice 3 drives it from `skyAt`.
 */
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

/** The road ahead walked for `view()`: samples every metre from the car to 120 m ahead. */
const VIEW_STEP = 1;
const VIEW_SAMPLES = 121;

/** The car's footprint, from the core (the same for the whole race). */
const CAR_SIZE = startCarPlace(ROAD_LAYOUT);

/**
 * What the stage draws: the drive's tick, the car's road distance, its offset from the centre line
 * (positive to the left) and its heading (radians, positive to the left), interpolated between two
 * ticks by the loop. The tick sets the time of day drawn (with the debug offset, `setDayOffset`).
 */
export interface CarPose {
  readonly tick: number;
  readonly distance: number;
  readonly offset: number;
  readonly heading: number;
}

/** A named camera, fitted to the viewport's aspect on every resize, or a frame given as it is. */
export type StageFrame = Frame | 'race' | 'title';

export interface StageOptions {
  /** The race's seed, for the scenery (the title drive shares it). */
  readonly seed: number;
  /** The road drawn first; the stage only samples it (the core extends it lazily). */
  readonly path: RoadPath;
  /** The camera at load: `'title'` unless the page opens on the race (`?race=1`). */
  readonly frame?: 'race' | 'title';
}

export interface Stage {
  /** Draws the world around the car at `pose` (floating origin) and keeps it as the last pose. */
  draw(pose: CarPose): void;
  /** Draws the last pose again, with the current road and camera. */
  redraw(): void;
  /**
   * The debug offset of the day, in whole ticks, added to the pose's tick from the next draw on (0
   * outside debug mode; spec 004 research R10).
   */
  setDayOffset(ticks: number): void;
  /** The sky as last drawn: the bodies' elevations and places, the stars and the colours (fresh objects). */
  sky(): SkySnapshot;
  /**
   * Draws the road of `path` from now on (the title drive's or the race's). Never samples more than
   * `-ROAD_START_Z + ROW_STEP` metres behind the pose, well inside the title drive's pruning margin.
   * Creates no GPU resource; the next draw shows it.
   */
  setPath(path: RoadPath): void;
  /**
   * The camera from now on: `'race'` or `'title'` are fitted to the aspect now and on every resize;
   * a `Frame` (Play's move, from `frameBetween`) is used as it is until the next call. Creates no GPU
   * resource; the next draw shows it.
   */
  setFrame(frame: StageFrame): void;
  /**
   * Renders the last pose and at once copies the picture into `target` (Play's overlay), scaled to
   * its canvas, in the same task, so the WebGL drawing buffer is still valid (research R4).
   */
  copyTo(target: CanvasRenderingContext2D): void;
  /** Fits the camera, the backdrop and the render size to the canvas, then redraws the last pose. */
  resize(): void;
  /** True once the car model is loaded and drawn. */
  isReady(): boolean;
  /** The camera's values for the current size and frame (a fresh object). */
  camera(): CameraSnapshot & { horizonShare: number };
  /** Measured screen positions of the last drawn picture (a fresh object). */
  view(): ViewSnapshot;
  /** Viewport size and memory counts (fresh objects). */
  info(): { viewport: ViewportSnapshot; renderer: RendererSnapshot };
  /** The scenery items drawn by the last `draw`. */
  drawnScenery(): readonly SceneryItem[];
}

const DEG = Math.PI / 180;

/**
 * The 3D stage: the renderer on the page's canvas, the screen-space backdrop (the sky of the time
 * of day drawn, from `skyAt`: gradient, stars, moon, sun, mountains) and the race scene (road,
 * props, car) under spec 001's sunrise light, seen by the camera of `frameFor`. The world is drawn
 * around a floating origin, the road's centre line at the car's distance (research R6): the
 * camera, the bend origin and the ground never move, while the road,
 * the props and the scenery are rewritten from the core's centre line on every `draw`, reusing the
 * same geometries, materials and textures. It reads the core's data and decides no rule
 * (constitution III).
 */
export function createStage(canvas: HTMLCanvasElement, options: StageOptions): Stage {
  const { seed } = options;
  let path = options.path;
  let frameChoice: StageFrame = options.frame ?? 'title';
  const renderer = new WebGLRenderer({ canvas, antialias: true });
  renderer.autoClear = false;
  renderer.setClearColor(SKY_COLOR);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const uniforms = createBendUniforms();
  const backdrop = createBackdrop();
  const scene = new Scene();
  const camera = new PerspectiveCamera(40, 1, NEAR, FAR);

  const road = createRoadMesh(uniforms);
  const props = createProps(uniforms);
  scene.add(road.group, props.group);
  scene.add(new HemisphereLight(SKY_TINT, GROUND_TINT, HEMISPHERE_INTENSITY));

  // The single shadow caster. Its target follows the car, and the light keeps the same place
  // relative to it, so the shadow camera (aimed from the light at the target) follows the car too.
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
  scene.add(sun, sun.target);

  let frame: Frame = frameFor(1);
  let aspect = 1;
  let width = 1;
  let height = 1;
  let dayOffset = 0;
  // The sky and its layout as last drawn.
  let drawnSky: SkyState = skyAt(0);
  let layout: BackdropLayout | undefined;
  let car: Object3D | undefined;
  let ready = false;
  // The last pose, rewritten in place by `draw`.
  const pose = { tick: 0, distance: 0, offset: CAR_SIZE.x, heading: 0 };
  // The car's place around the floating origin at the last pose.
  const carAt = new Vector3();
  // The sun's direction from the car (unit vector), set by `resize` from the camera's heading.
  const sunDirection = new Vector3(0, 1, 0);

  function placeSun(heading: Frame['heading']): void {
    // The camera's right on the ground is (−heading.z, heading.x); the sun stands ahead and to the
    // right of the camera's heading, so the car's shadow falls back and to the side on the road.
    const azimuth = SUN_AZIMUTH_DEG * DEG;
    const elevation = SUN_ELEVATION_DEG * DEG;
    const dx = heading.x * Math.cos(azimuth) - heading.z * Math.sin(azimuth);
    const dz = heading.z * Math.cos(azimuth) + heading.x * Math.sin(azimuth);
    sunDirection.set(dx * Math.cos(elevation), Math.sin(elevation), dz * Math.cos(elevation));
  }

  function render(): void {
    renderer.clear();
    renderer.render(backdrop.scene, backdrop.camera);
    renderer.clearDepth();
    renderer.render(scene, camera);
  }

  // The road's left normal at the anchor, rewritten by `anchorNormal`.
  const normal = { x: 1, z: 0 };
  /** The road's left normal at the anchor, (cos, −sin) of the road's heading at the car. */
  function anchorNormal(distance: number): { readonly x: number; readonly z: number } {
    const heading = headingAt(path, distance);
    normal.x = Math.cos(heading);
    normal.z = -Math.sin(heading);
    return normal;
  }

  function draw(next: CarPose): void {
    pose.tick = next.tick;
    pose.distance = next.distance;
    pose.offset = next.offset;
    pose.heading = next.heading;
    const samples = sampleCentreLine(
      path,
      pose.distance,
      roadRowsFrom(pose.distance),
      ROW_STEP,
      ROAD_ROWS,
    );
    road.update(samples);
    props.update(samples, sceneryWindow(seed, pose.distance));

    // The anchor is the origin; the car stands at its offset along the road's normal there.
    const left = anchorNormal(pose.distance);
    carAt.set(pose.offset * left.x, 0, pose.offset * left.z);
    if (car) {
      car.position.copy(carAt);
      // Rotation about +Y turns +Z toward +X, the road's left: the same sign as the heading.
      car.rotation.set(0, pose.heading, 0);
    }
    sun.target.position.copy(carAt);
    sun.position.copy(carAt).addScaledVector(sunDirection, SUN_DISTANCE);

    // The day: the interpolated tick plus the debug offset, as seconds into the day.
    const dayTick = (pose.tick + dayOffset) % DAY_TICKS;
    drawnSky = skyAt(dayTick / TICKS_PER_SECOND);
    layout = backdrop.update(frame.horizonShare, aspect, drawnSky);
    render();
  }

  /** Points the camera, the sun and the backdrop at `frameChoice` for the current aspect. */
  function applyFrame(): void {
    if (frameChoice === 'race') frame = frameFor(aspect);
    else if (frameChoice === 'title') {
      frame = frameFor(aspect, { ...TITLE_CAMERA, aimSide: titleAimSide(aspect) });
    } else frame = frameChoice;
    camera.fov = frame.fovDeg;
    camera.aspect = aspect;
    camera.position.set(frame.position.x, frame.position.y, frame.position.z);
    camera.lookAt(frame.target.x, frame.target.y, frame.target.z);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    placeSun(frame.heading);
  }

  function resize(): void {
    width = Math.max(canvas.clientWidth, 1);
    height = Math.max(canvas.clientHeight, 1);
    aspect = width / height;
    applyFrame();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, PIXEL_RATIO_CAP));
    backdrop.setPixelRatio(renderer.getPixelRatio());
    renderer.setSize(width, height, false);
    draw(pose);
  }

  // One scratch vector for every projection; the view is measured only when asked.
  const scratch = new Vector3();
  function share(point: Vec3): { x: number; y: number } {
    const p = bendPoint(point, frame);
    scratch.set(p.x, p.y, p.z).project(camera);
    return { x: (scratch.x + 1) / 2, y: (1 - scratch.y) / 2 };
  }

  /** The centre line at the last pose from 1 m behind the car to 120 m ahead, every metre. */
  function viewSamples(): CentreLineSamples {
    return sampleCentreLine(
      path,
      pose.distance,
      pose.distance - VIEW_STEP,
      VIEW_STEP,
      VIEW_SAMPLES + 1,
    );
  }

  function view(): ViewSnapshot {
    const { heading, horizonDistance } = frame;
    const horizon = share({ x: heading.x * horizonDistance, y: 0, z: heading.z * horizonDistance });
    const line = viewSamples();
    // line index 0 is 1 m behind the car, 1 the anchor, 2 one metre ahead.
    const ahead = { s: line.s.slice(1), x: line.x.slice(1), z: line.z.slice(1) };

    // The farthest centre-line point the road reaches toward the horizon: where its distance along
    // the camera's heading reaches the horizon distance (or the end of the samples).
    let roadFar: Vec3 = { x: ahead.x[ahead.x.length - 1]!, y: 0, z: ahead.z[ahead.z.length - 1]! };
    for (let i = 1; i < ahead.s.length; i++) {
      const f1 = ahead.x[i]! * heading.x + ahead.z[i]! * heading.z;
      if (f1 < horizonDistance) continue;
      const f0 = ahead.x[i - 1]! * heading.x + ahead.z[i - 1]! * heading.z;
      const t = (horizonDistance - f0) / (f1 - f0);
      roadFar = {
        x: ahead.x[i - 1]! + (ahead.x[i]! - ahead.x[i - 1]!) * t,
        y: 0,
        z: ahead.z[i - 1]! + (ahead.z[i]! - ahead.z[i - 1]!) * t,
      };
      break;
    }

    // The car's box, turned by its heading at its offset along the road's normal.
    const forward = { x: Math.sin(pose.heading), z: Math.cos(pose.heading) };
    const left = { x: forward.z, z: -forward.x };
    let boxLeft = Infinity;
    let boxTop = Infinity;
    let boxRight = -Infinity;
    let boxBottom = -Infinity;
    for (const dx of [-CAR_SIZE.width / 2, CAR_SIZE.width / 2]) {
      for (const y of [0, CAR_HEIGHT]) {
        for (const dz of [-CAR_SIZE.length / 2, CAR_SIZE.length / 2]) {
          const corner = share({
            x: carAt.x + dx * left.x + dz * forward.x,
            y,
            z: carAt.z + dx * left.z + dz * forward.z,
          });
          boxLeft = Math.min(boxLeft, corner.x);
          boxRight = Math.max(boxRight, corner.x);
          boxTop = Math.min(boxTop, corner.y);
          boxBottom = Math.max(boxBottom, corner.y);
        }
      }
    }
    const carCentre = share({ x: carAt.x, y: CAR_HEIGHT / 2, z: carAt.z });

    // The centre line 1 m before and after the car, in CSS pixels so the aspect is accounted for.
    const back = share({ x: line.x[0]!, y: 0, z: line.z[0]! });
    const next = share({ x: line.x[2]!, y: 0, z: line.z[2]! });
    const roadAngleDeg =
      Math.atan2(Math.abs((next.x - back.x) * width), Math.abs((next.y - back.y) * height)) / DEG;

    const normal = anchorNormal(pose.distance);
    const barrier = ROAD_LAYOUT.barrierOffset;
    const drawn = props.drawnScenery();
    const metres = visibleAhead(ahead, frame, aspect);
    return {
      horizonShare: horizon.y,
      horizonDistance,
      roadAhead: roadRowsFrom(pose.distance) + (ROAD_ROWS - 1) * ROW_STEP - pose.distance,
      farthestScenery: drawn.reduce(
        (far, item) => Math.max(far, item.s - pose.distance),
        -Infinity,
      ),
      roadFarShare: share(roadFar).y,
      carBox: { left: boxLeft, top: boxTop, right: boxRight, bottom: boxBottom },
      carCentre,
      roadAngleDeg,
      barrierShares: {
        left: share({ x: barrier * normal.x, y: 0, z: barrier * normal.z }).x,
        right: share({ x: -barrier * normal.x, y: 0, z: -barrier * normal.z }).x,
      },
      sunCentre: { x: layout?.sun.x ?? 0, y: layout?.sun.y ?? 0 },
      visibleAhead: { metres, seconds: metres / TOP_SPEED },
    };
  }

  function sky(): SkySnapshot {
    const { colors } = drawnSky;
    return {
      sun: bodySnapshot(drawnSky.sun, layout?.sun),
      moon: bodySnapshot(drawnSky.moon, layout?.moon),
      stars: drawnSky.stars,
      colors: {
        top: rgb(colors.top),
        horizon: rgb(colors.horizon),
        mountains: rgb(colors.mountains),
      },
    };
  }

  function cameraValues(): CameraSnapshot & { horizonShare: number } {
    return {
      horizonShare: frame.horizonShare,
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
      draw(pose);
      ready = true;
    },
    (error: unknown) => {
      // The scene stays without the car; `ready` stays false (spec "Later": a car that never loads).
      console.warn('The car model could not be loaded.', error);
    },
  );

  return {
    draw,
    redraw: () => draw(pose),
    setDayOffset(ticks) {
      dayOffset = ticks;
    },
    sky,
    setPath(next) {
      path = next;
    },
    setFrame(next) {
      frameChoice = next;
      applyFrame();
    },
    copyTo(target) {
      render();
      target.drawImage(canvas, 0, 0, target.canvas.width, target.canvas.height);
    },
    resize,
    isReady: () => ready,
    camera: cameraValues,
    view,
    info,
    drawnScenery: () => props.drawnScenery(),
  };
}

function bodySnapshot(body: SkyBody, place: DiscPlace | undefined): BodySnapshot {
  return {
    elevationDeg: body.elevationDeg,
    centre: { x: place?.x ?? 0, y: place?.y ?? 0 },
    radius: place?.radius ?? 0,
    radiusX: place?.radiusX ?? 0,
  };
}

function rgb(color: Rgb): { r: number; g: number; b: number } {
  return { r: color.r, g: color.g, b: color.b };
}
