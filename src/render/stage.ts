import {
  DirectionalLight,
  HemisphereLight,
  PCFShadowMap,
  PerspectiveCamera,
  Scene,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
  type Object3D,
} from 'three';
import { BARRIER_CONTACT, STEER_ANGLE_MAX, TICKS_PER_SECOND, TOP_SPEED } from '../core/car';
import { DAY_TICKS } from '../core/day-clock';
import { ROAD_LAYOUT, startCarPlace } from '../core/road';
import {
  headingAt,
  MAX_HEADING_DEG,
  sampleCentreLine,
  type CentreLineSamples,
  type RoadPath,
} from '../core/road-path';
import type { SceneryItem } from '../core/scenery';
import type { TrafficPlan } from '../core/traffic';
import type {
  BodySnapshot,
  CameraSnapshot,
  CssRect,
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
import { KEY_MAX, SKY_MAX, skyAt, type Rgb, type SkyBody, type SkyState } from './day-sky';
import { lightDirection, SHADOW_BOX } from './light-geometry';
import { createProps, sceneryWindow } from './props';
import { createRoadMesh } from './road-mesh';
import { ROAD_ROWS, ROW_STEP, roadRowsFrom } from './road-window';
import { TRAFFIC_DRAW_WINDOW } from './traffic-window';
import { shakeAt } from './shake';
import { createVehicles, type DrawnVehicle } from './vehicles';
import { visibleAhead } from './visible-ahead';
import { VEHICLE_SIZE } from '../core/traffic';

/** The sky before sunrise. Keep in sync with the page background in src/style.css. */
export const SKY_COLOR = 0x1d2550;
/** The device pixel ratio is capped here, so a phone does not draw 9 pixels per CSS pixel. */
export const PIXEL_RATIO_CAP = 2;
/** The car model's height, in metres, for the measured car box. */
export const CAR_HEIGHT = 1.65;

/** The shadow map's side in texels (spec 004 research R7). */
const SHADOW_MAP_SIZE = 1024;
/** Pushes the shadow lookup along the receiver's normal, against acne under grazing light (R7). */
const SHADOW_NORMAL_BIAS = 0.02;
/** The hemisphere light's ground colour; its sky colour and intensity follow the day. */
const GROUND_TINT = 0x4a4038;

/** The road ahead walked for `view()`: samples every metre from the car to 120 m ahead. */
const VIEW_STEP = 1;
const VIEW_SAMPLES = 121;

/** Road headings sampled each side of straight for the car's sweep. */
const SWEEP_HEADINGS = 4;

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
  /** Ticks since the last crash while control is off, else −1: the drawn car shakes (R10). */
  readonly shake: number;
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
  /**
   * The traffic drawn from now on (the race's plan), or none (the title drive). Vehicles are placed
   * at the pose's tick, never with the debug day offset. Creates no GPU resource.
   */
  setTraffic(plan: TrafficPlan | null): void;
  /** The vehicles drawn by the last `draw` (fresh objects). */
  drawnVehicles(): DrawnVehicle[];
}

const DEG = Math.PI / 180;

/**
 * The 3D stage: the renderer on the page's canvas, the screen-space backdrop (the sky of the time
 * of day drawn, from `skyAt`: gradient, stars, moon, sun, mountains) and the race scene (road,
 * props, car) under the day's key light and sky light, seen by the camera of `frameFor`. The
 * world is drawn around a floating origin, the road's centre line at the car's distance (research
 * R6): the camera, the bend origin and the ground never move, while the road, the props, the
 * scenery and the lights are rewritten from the core's centre line on every `draw`, reusing the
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
  const vehicles = createVehicles(uniforms);
  let traffic: TrafficPlan | null = null;
  scene.add(road.group, props.group, vehicles.group);
  // The sky's light: its sky colour and intensity are written by every draw from `skyAt`.
  const skyLight = new HemisphereLight(0xffffff, GROUND_TINT, 0);
  scene.add(skyLight);

  // The key light, the single shadow caster: the sun by day, the moon by night (research R6). Its
  // target follows the car, and the light stands `SHADOW_BOX.lightDistance` from it toward the sun
  // or the moon, so the shadow camera (aimed from the light at the target) follows the car too.
  // `castShadow` stays on all day and the shadows fade through `shadow.intensity` (research R7), so
  // no shader program is recompiled and nothing is created as the day passes.
  const key = new DirectionalLight(0xffffff, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(SHADOW_MAP_SIZE, SHADOW_MAP_SIZE);
  const shadowCamera = key.shadow.camera;
  shadowCamera.left = -SHADOW_BOX.halfSize;
  shadowCamera.right = SHADOW_BOX.halfSize;
  shadowCamera.top = SHADOW_BOX.halfSize;
  shadowCamera.bottom = -SHADOW_BOX.halfSize;
  shadowCamera.near = SHADOW_BOX.near;
  shadowCamera.far = SHADOW_BOX.far;
  shadowCamera.updateProjectionMatrix();
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = SHADOW_NORMAL_BIAS;
  scene.add(key, key.target);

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
  const pose = { tick: 0, distance: 0, offset: CAR_SIZE.x, heading: 0, shake: -1 };
  // The car's place around the floating origin at the last pose.
  const carAt = new Vector3();
  // The key light's direction from the car (unit vector) as last drawn.
  const keyDirection = new Vector3(0, 1, 0);

  /** Points and colours the key light and the sky light for `sky`, with the camera's heading. */
  function light(sky: SkyState): void {
    const { key: keyState, sky: skyState } = sky.light;
    const d = lightDirection(frame.heading, keyState.elevationDeg, keyState.sideDeg);
    keyDirection.set(d.x, d.y, d.z);
    key.target.position.copy(carAt);
    key.position.copy(carAt).addScaledVector(keyDirection, SHADOW_BOX.lightDistance);
    key.color.setRGB(keyState.color.r, keyState.color.g, keyState.color.b, SRGBColorSpace);
    key.intensity = keyState.strength * KEY_MAX;
    key.shadow.intensity = sky.shadows.visibility;
    skyLight.color.setRGB(skyState.color.r, skyState.color.g, skyState.color.b, SRGBColorSpace);
    skyLight.intensity = skyState.strength * SKY_MAX;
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
    pose.shake = next.shake;
    const samples = sampleCentreLine(
      path,
      pose.distance,
      roadRowsFrom(pose.distance),
      ROW_STEP,
      ROAD_ROWS,
    );
    road.update(samples);
    props.update(samples, sceneryWindow(seed, pose.distance));
    vehicles.update(traffic, pose.tick, pose.distance, samples);

    // The anchor is the origin; the car stands at its offset along the road's normal there.
    const left = anchorNormal(pose.distance);
    carAt.set(pose.offset * left.x, 0, pose.offset * left.z);
    if (car) {
      // The crash's shake moves the drawn car only, never the pose's place or the camera.
      const shake = shakeAt(pose.shake);
      car.position.set(carAt.x + shake.offset * left.x, 0, carAt.z + shake.offset * left.z);
      // Rotation about +Y turns +Z toward +X, the road's left: the same sign as the heading.
      car.rotation.set(0, pose.heading + shake.yaw, 0);
    }

    // The day: the interpolated tick plus the debug offset, as seconds into the day.
    const dayTick = (pose.tick + dayOffset) % DAY_TICKS;
    drawnSky = skyAt(dayTick / TICKS_PER_SECOND);
    layout = backdrop.update(frame.horizonShare, aspect, drawnSky);
    light(drawnSky);
    vehicles.shade(keyDirection, drawnSky.light.key.strength, drawnSky.shadows.visibility);
    render();
  }

  /** Points the camera at `frameChoice` for the current aspect (the lights follow at the next draw). */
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
    const box = carBoxAt(carAt.x, carAt.z, pose.heading);
    const carSweep = sweep();
    // The nose of a vehicle at the traffic draw window's near end.
    const nearEnd = -TRAFFIC_DRAW_WINDOW.behind + VEHICLE_SIZE.truck.length / 2;
    const near = sampleCentreLine(path, pose.distance, pose.distance + nearEnd, 1, 1);
    const trafficNearY = share({ x: near.x[0]!, y: 0, z: near.z[0]! }).y;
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
      carBox: box,
      carCentre,
      roadAngleDeg,
      barrierShares: {
        left: share({ x: barrier * normal.x, y: 0, z: barrier * normal.z }).x,
        right: share({ x: -barrier * normal.x, y: 0, z: -barrier * normal.z }).x,
      },
      sunCentre: { x: layout?.sun.x ?? 0, y: layout?.sun.y ?? 0 },
      visibleAhead: { metres, seconds: metres / TOP_SPEED },
      carSweep,
      trafficNearY,
    };
  }

  /**
   * The car's sweep in CSS px: the union of its on-screen boxes from barrier to barrier, at every
   * road heading the road can take (±`MAX_HEADING_DEG`) and every angle steering can build against
   * it (±`STEER_ANGLE_MAX`), so one layout of the scoreboard holds on every curve. The camera never
   * turns, so it depends on the viewport and the frame only.
   */
  function sweep(): CssRect {
    let left = Infinity;
    let top = Infinity;
    let right = -Infinity;
    let bottom = -Infinity;
    const maxRoad = MAX_HEADING_DEG * DEG;
    for (let i = -SWEEP_HEADINGS; i <= SWEEP_HEADINGS; i++) {
      const road = (maxRoad * i) / SWEEP_HEADINGS;
      const across = { x: Math.cos(road), z: -Math.sin(road) };
      for (const offset of [-BARRIER_CONTACT, 0, BARRIER_CONTACT]) {
        for (const angle of [-STEER_ANGLE_MAX, 0, STEER_ANGLE_MAX]) {
          const box = carBoxAt(offset * across.x, offset * across.z, road + angle);
          left = Math.min(left, box.left);
          top = Math.min(top, box.top);
          right = Math.max(right, box.right);
          bottom = Math.max(bottom, box.bottom);
        }
      }
    }
    return { left: left * width, top: top * height, right: right * width, bottom: bottom * height };
  }

  /** The car's on-screen box (shares) standing at (x, z) around the anchor, turned by `heading`. */
  function carBoxAt(x: number, z: number, heading: number): CssRect {
    const forward = { x: Math.sin(heading), z: Math.cos(heading) };
    const left = { x: forward.z, z: -forward.x };
    let boxLeft = Infinity;
    let boxTop = Infinity;
    let boxRight = -Infinity;
    let boxBottom = -Infinity;
    for (const dx of [-CAR_SIZE.width / 2, CAR_SIZE.width / 2]) {
      for (const y of [0, CAR_HEIGHT]) {
        for (const dz of [-CAR_SIZE.length / 2, CAR_SIZE.length / 2]) {
          const corner = share({
            x: x + dx * left.x + dz * forward.x,
            y,
            z: z + dx * left.z + dz * forward.z,
          });
          boxLeft = Math.min(boxLeft, corner.x);
          boxRight = Math.max(boxRight, corner.x);
          boxTop = Math.min(boxTop, corner.y);
          boxBottom = Math.max(boxBottom, corner.y);
        }
      }
    }
    return { left: boxLeft, top: boxTop, right: boxRight, bottom: boxBottom };
  }

  /**
   * The car's shadow on screen as last drawn: degrees from straight down toward the right, from
   * the car's foot to a point 1 m along the shadow on the ground. The near point keeps the
   * projection in front of the camera even when the sun is a sliver and the shadow's tip lies
   * kilometres away behind it (spec 004 contract). 0 when the shadows are off.
   */
  function shadowDirectionDeg(): number {
    if (drawnSky.shadows.visibility <= 0) return 0;
    const ground = Math.hypot(keyDirection.x, keyDirection.z);
    if (ground === 0) return 0;
    const foot = share({ x: carAt.x, y: 0, z: carAt.z });
    const along = share({
      x: carAt.x - keyDirection.x / ground,
      y: 0,
      z: carAt.z - keyDirection.z / ground,
    });
    return Math.atan2((along.x - foot.x) * width, (along.y - foot.y) * height) / DEG;
  }

  function sky(): SkySnapshot {
    const { colors, light: lights, shadows } = drawnSky;
    return {
      sun: bodySnapshot(drawnSky.sun, layout?.sun),
      moon: bodySnapshot(drawnSky.moon, layout?.moon),
      stars: drawnSky.stars,
      colors: {
        top: rgb(colors.top),
        horizon: rgb(colors.horizon),
        mountains: rgb(colors.mountains),
      },
      light: {
        key: {
          source: lights.key.source,
          color: rgb(lights.key.color),
          strength: lights.key.strength,
        },
        sky: { color: rgb(lights.sky.color), strength: lights.sky.strength },
        level: lights.level,
      },
      shadows: {
        visibility: shadows.visibility,
        directionDeg: shadowDirectionDeg(),
        length: shadows.length,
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
    setTraffic(plan) {
      traffic = plan;
    },
    drawnVehicles: () => vehicles.drawnVehicles().map((v) => ({ ...v })),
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
