/**
 * The two city models: every use of Three.js in the app. One canvas shows both
 * halves through one camera, so the cities always share a scale and an angle.
 * It draws only when something has changed.
 */

import {
  BufferAttribute,
  BufferGeometry,
  Color,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { INK, REACH_CLASS, SURFACE } from '../../theme';
import { BASE } from './blocks';
import type { ModelCity } from './blocks';
import { columnShape } from './columnShape';
import { NEAREST_METRES_PER_PIXEL, frameDistance, viewFor } from './framing';
import type { Rect } from './framing';
import { FADE_MS, RISE_MS, fadeShare, riseShare } from './motion';

/** One city's half of the host and the part of it its words leave free, from the host's top left. Both halves' must be the same size. */
export interface HalfLayout {
  half: Rect;
  free: Rect;
}

export interface CityScene {
  /** The city in a half, or none. A new one rises from the ground, unless `still`. */
  setCity: (half: 0 | 1, city: ModelCity | null) => void;
  /** Each block's class (see `missingClasses`). Colours already showing fade to the new ones, unless `still`. */
  setClasses: (half: 0 | 1, classes: Uint8Array) => void;
  setLayout: (width: number, height: number, halves: readonly [HalfLayout, HalfLayout]) => void;
  turn: (leftRadians: number, upRadians: number) => void;
  zoom: (factor: number) => void;
  resetView: () => void;
  dispose: () => void;
}

interface SceneOptions {
  /** No movement of its own: for people who ask for less motion. */
  still: boolean;
  /** The scale at the cities' middles, and whether the visitor has moved the view. */
  onView: (view: { metresPerPixel: number; moved: boolean }) => void;
}

const LENS_DEGREES = 32;
const LENS_TAN = Math.tan((LENS_DEGREES * Math.PI) / 360);
const OPENING_TILT = 0.82;
/** From nearly straight down to nearly along the ground, measured from straight down. */
const STEEPEST = 0.15;
const SHALLOWEST = Math.PI / 2 - 0.09;
const FURTHEST = 2;
const MAX_PIXEL_RATIO = 2;

/** Narrower than the real block, so neighbours stay apart. */
const COLUMN_WIDTH = 0.94;
/** Where a matrix holds its upward scale. */
const SCALE_Y = 5;

/** By class. The last is `noAnswer`'s: the grey of a building nobody lives in, which claims nothing either. */
const CLASS_COLOURS = [REACH_CLASS.allMet, REACH_CLASS.oneMissing, REACH_CLASS.twoPlusMissing, SURFACE.uncounted].map(
  (c) => new Color(c),
);

interface Half {
  scene: Scene;
  model: Model | null;
}

interface Model {
  city: ModelCity;
  columns: InstancedMesh;
  colours: InstancedBufferAttribute;
  base: InstancedMesh;
  /** Null until the first classes arrive; those are put on at once. */
  target: Float32Array | null;
  /** The colours a fade started from. */
  before: Float32Array;
  /** When each movement began; it counts from the first frame that draws it. */
  rise: Movement | null;
  fade: Movement | null;
}

interface Movement {
  startedAt: number | null;
}

function geometryOf(city: ModelCity, width: number): BufferGeometry {
  const { positions, shades } = columnShape(city.outline, width);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('color', new BufferAttribute(shades, 3));
  return geometry;
}

function setHeights({ city, columns }: Model, elapsedMs: number): void {
  const matrices = columns.instanceMatrix.array;
  for (let i = 0; i < city.count; i++) {
    const distanceShare = city.radius > 0 ? Math.hypot(city.x[i], city.z[i]) / city.radius : 0;
    matrices[i * 16 + SCALE_Y] = city.height[i] * riseShare(elapsedMs, distanceShare);
  }
  columns.instanceMatrix.needsUpdate = true;
}

function setColours({ colours, target, before }: Model, share: number): void {
  if (!target) return;
  const shown = colours.array;
  for (let i = 0; i < target.length; i++) shown[i] = before[i] + (target[i] - before[i]) * share;
  colours.needsUpdate = true;
}

export function createCityScene(host: HTMLElement, { still, onView }: SceneOptions): CityScene {
  // A canvas of its own, never one React made: giving up a canvas's context is
  // final, and React's development mode mounts everything twice.
  const canvas = document.createElement('canvas');
  Object.assign(canvas.style, { position: 'absolute', inset: '0', display: 'block', outline: 'none' });
  host.append(canvas);

  const renderer = new WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO));

  const camera = new PerspectiveCamera(LENS_DEGREES);
  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = false;
  controls.minPolarAngle = STEEPEST;
  controls.maxPolarAngle = SHALLOWEST;

  // Unlit: the shape carries its own shading, so a top is exactly its class colour.
  const columnMaterial = new MeshBasicMaterial({ vertexColors: true });
  const baseMaterial = new MeshBasicMaterial({ vertexColors: true, color: SURFACE.modelBase });

  const halves: readonly [Half, Half] = [
    { scene: new Scene(), model: null },
    { scene: new Scene(), model: null },
  ];
  let layout: { width: number; height: number; halves: readonly [HalfLayout, HalfLayout] } | null = null;
  let moved = false;
  let frame: number | null = null;

  const models = () => halves.flatMap(({ model }) => (model ? [model] : []));

  /** As near as one kilometre filling the scale bar, or the opening view if that is nearer still, and twice as far as it. */
  function limitZoom(opening: number, viewportHeight: number): void {
    controls.minDistance = Math.min(opening, (NEAREST_METRES_PER_PIXEL * viewportHeight) / (2 * LENS_TAN));
    controls.maxDistance = opening * FURTHEST;
  }

  function draw(): void {
    if (!layout) return;
    const { width, height } = layout;
    const distance = controls.getDistance();
    const furthest = Math.max(0, ...models().map(({ city }) => city.radius));
    camera.near = distance / 50;
    camera.far = distance * 2 + furthest * 2;
    camera.updateProjectionMatrix();

    renderer.setScissorTest(false);
    // Each time, because a restored context goes back to black.
    renderer.setClearColor(INK);
    renderer.clear();
    renderer.setScissorTest(true);
    let viewportHeight = height;
    layout.halves.forEach(({ half, free }, i) => {
      const { viewport } = viewFor(half, free);
      viewportHeight = viewport.height;
      // Three.js measures from the bottom.
      renderer.setViewport(viewport.x, height - viewport.y - viewport.height, viewport.width, viewport.height);
      renderer.setScissor(half.x, height - half.y - half.height, half.width, half.height);
      if (halves[i].model && width > 0) renderer.render(halves[i].scene, camera);
    });
    // Until a city has been framed there is no scale to speak of.
    if (models().length > 0) onView({ metresPerPixel: (2 * distance * LENS_TAN) / viewportHeight, moved });
  }

  /** Moves whatever is moving, and says whether anything still is. */
  function advance(now: number): boolean {
    let moving = false;
    for (const model of models()) {
      if (model.rise) {
        model.rise.startedAt ??= now;
        const elapsed = now - model.rise.startedAt;
        setHeights(model, elapsed);
        if (elapsed >= RISE_MS) model.rise = null;
        else moving = true;
      }
      if (model.fade) {
        model.fade.startedAt ??= now;
        const elapsed = now - model.fade.startedAt;
        setColours(model, fadeShare(elapsed));
        if (elapsed >= FADE_MS) model.fade = null;
        else moving = true;
      }
    }
    return moving;
  }

  function invalidate(): void {
    frame ??= requestAnimationFrame((now) => {
      frame = null;
      const moving = advance(now);
      draw();
      if (moving) invalidate();
    });
  }

  /** The opening view: as near as every column of both cities allows. */
  function resetView(): void {
    const cities = models().map(({ city }) => city);
    if (!layout || cities.length === 0) return;
    const { viewport, room } = viewFor(layout.halves[0].half, layout.halves[0].free);
    if (viewport.width <= 0 || viewport.height <= 0 || room.x <= 0 || room.y <= 0) return;
    camera.aspect = viewport.width / viewport.height;
    const distance = frameDistance(cities, { aspect: camera.aspect, tan: LENS_TAN, tilt: OPENING_TILT, room });
    limitZoom(distance, viewport.height);
    camera.position.set(0, Math.sin(OPENING_TILT) * distance, Math.cos(OPENING_TILT) * distance);
    controls.update();
    // After the update, which reports a change like any other.
    moved = false;
    invalidate();
  }

  controls.addEventListener('change', () => {
    moved = true;
    invalidate();
  });
  canvas.addEventListener('webglcontextrestored', invalidate);

  function remove(half: Half): void {
    if (!half.model) return;
    const { columns, base } = half.model;
    half.scene.remove(columns, base);
    for (const mesh of [columns, base]) {
      mesh.geometry.dispose();
      mesh.dispose();
    }
    half.model = null;
  }

  function add(half: Half, city: ModelCity): void {
    const columns = new InstancedMesh(geometryOf(city, COLUMN_WIDTH), columnMaterial, city.count);
    const base = new InstancedMesh(geometryOf(city, BASE.width), baseMaterial, city.count);
    const place = new Matrix4();
    for (let i = 0; i < city.count; i++) {
      columns.setMatrixAt(i, place.makeScale(1, city.height[i], 1).setPosition(city.x[i], 0, city.z[i]));
      base.setMatrixAt(i, place.makeScale(1, BASE.depth, 1).setPosition(city.x[i], BASE.top - BASE.depth, city.z[i]));
    }
    const colours = new InstancedBufferAttribute(new Float32Array(city.count * 3), 3);
    columns.instanceColor = colours;
    // Both are always in view, and working out their bounds takes a pass over every block.
    columns.frustumCulled = false;
    base.frustumCulled = false;
    half.scene.add(base, columns);
    half.model = {
      city,
      columns,
      colours,
      base,
      target: null,
      before: new Float32Array(city.count * 3),
      rise: still ? null : { startedAt: null },
      fade: null,
    };
  }

  return {
    setCity: (which, city) => {
      const half = halves[which];
      remove(half);
      if (city) {
        add(half, city);
        resetView();
      }
      invalidate();
    },

    setClasses: (which, classes) => {
      const { model } = halves[which];
      if (!model || classes.length !== model.city.count) return;
      const first = model.target === null;
      model.target ??= new Float32Array(classes.length * 3);
      model.before.set(model.colours.array);
      for (let i = 0; i < classes.length; i++) CLASS_COLOURS[classes[i]].toArray(model.target, i * 3);
      if (first || still) setColours(model, 1);
      else model.fade = { startedAt: null };
      invalidate();
    },

    setLayout: (width, height, nextHalves) => {
      if (width <= 0 || height <= 0) return;
      layout = { width, height, halves: nextHalves };
      renderer.setSize(width, height);
      if (moved) {
        const { viewport } = viewFor(nextHalves[0].half, nextHalves[0].free);
        camera.aspect = viewport.width / viewport.height;
        limitZoom(controls.maxDistance / FURTHEST, viewport.height);
        invalidate();
      } else {
        resetView();
      }
    },

    turn: (leftRadians, upRadians) => {
      controls.rotateLeft(leftRadians);
      controls.rotateUp(upRadians);
    },
    // Three.js multiplies the distance by this, so nearer is a number below one.
    zoom: (factor) => controls.dollyIn(1 / factor),
    resetView,

    dispose: () => {
      if (frame !== null) cancelAnimationFrame(frame);
      canvas.removeEventListener('webglcontextrestored', invalidate);
      controls.dispose();
      halves.forEach(remove);
      columnMaterial.dispose();
      baseMaterial.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
