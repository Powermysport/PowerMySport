/**
 * The pathway road as a three.js scene: one camera over a ground plane, a winding road
 * made of a few triangle strips, and pins standing on it. The stops themselves stay HTML
 * buttons, so this module hands their screen positions back by projecting them through the
 * same camera.
 *
 * Built to be cheap. There is no render loop: the caller renders when something changes
 * (a tween frame or a resize). Meshes are flat and unlit, share a handful of materials, and
 * every buffer is allocated once and rewritten in place.
 *
 * `collapse` morphs the road from the 3D view down to a flat strip: the camera pitches to
 * look straight down and the road's points slide onto a straight line. The strip's pixel
 * layout matches `roadGeometry`, so labels and tap targets agree in both renderers.
 */
import {
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  Fog,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  SRGBColorSpace,
  Scene,
  Vector3,
  WebGLRenderer,
} from "three";

import {
  DASH_FILL,
  DASH_HALF_SHARE,
  DASH_PERIOD,
  FULL_RADIUS,
  PIN_LIFT,
  SAMPLES_PER_LEG,
  STOP_SHRINK_FLOOR,
  STRIP_MARGIN,
  STRIP_MARGIN_COMPACT,
  STRIP_MID,
  STRIP_MID_NARROW,
  STRIP_RADIUS,
  STRIP_ROAD_HALF,
  clamp,
  lerp,
  roadCurve,
} from "./roadGeometry";

export interface RoadWorldState {
  /** 0 = 3D road, 1 = flat strip. */
  readonly collapse: number;
  /** Where the travelled line ends, in stop units (0 = first stop). */
  readonly position: number;
  readonly open: boolean;
}

export interface ProjectedStop {
  readonly x: number;
  /** Centre of the pin head. */
  readonly y: number;
  /** Where the pin touches the road. */
  readonly baseX: number;
  readonly baseY: number;
  readonly radius: number;
}

export interface RoadWorld {
  readonly scene: Scene;
  readonly camera: PerspectiveCamera;
  /** Canvas height in CSS pixels: the full road's height, whatever the strip shrinks to. */
  readonly height: number;
  update(state: RoadWorldState): void;
  stops(): ProjectedStop[];
  dispose(): void;
}

const PAPER = "#f8f3ea";
const COLOURS = {
  verge: "#cbc0aa",
  bed: "#b9ad97",
  dash: "#fbf8f1",
  ink: "#1c1b1a",
} as const;

/** Fog distances (camera units) while the road is open: the far end fades into the page. */
const FOG_NEAR = 3;
const FOG_FAR = 16;
/** Flat strip: far beyond the scene, so fog never touches it. */
const FOG_OFF = 1000;

const VERGE_PX = 3;
const TRAVEL_HALF_SHARE = 0.075;
const TRAVEL_HALF_STRIP_PX = 1.25;
const SHADOW_SHARE = 0.95;
const SHADOW_OPACITY = 0.2;
const STEM_OPACITY = 0.55;
/** Strip length in ground units; the strip camera then fits it to the road width. */
const STRIP_LENGTH = 1;
const STRIP_LINE_Z = 4;
/** The strip is considered gone from the 3D layers beyond this collapse. */
const FLAT_ENOUGH = 0.99;

/** Triangle-strip indices for `pairs` left/right vertex pairs. */
function stripIndices(pairs: number): Uint16Array {
  const indices = new Uint16Array(Math.max(0, pairs - 1) * 6);
  for (let i = 0; i < pairs - 1; i += 1) {
    const a = i * 2;
    indices.set([a, a + 1, a + 2, a + 1, a + 3, a + 2], i * 6);
  }
  return indices;
}

function quadIndices(quads: number): Uint16Array {
  const indices = new Uint16Array(quads * 6);
  for (let i = 0; i < quads; i += 1) {
    const a = i * 4;
    indices.set([a, a + 1, a + 2, a, a + 2, a + 3], i * 6);
  }
  return indices;
}

function dynamicGeometry(vertexCount: number, index: Uint16Array): BufferGeometry {
  const geometry = new BufferGeometry();
  const position = new BufferAttribute(new Float32Array(vertexCount * 3), 3);
  position.setUsage(DynamicDrawUsage);
  geometry.setAttribute("position", position);
  geometry.setIndex(new BufferAttribute(index, 1));
  return geometry;
}

function flatMaterial(color: string, opacity = 1): MeshBasicMaterial {
  return new MeshBasicMaterial({
    color: new Color(color),
    side: DoubleSide,
    depthTest: false,
    depthWrite: false,
    transparent: opacity < 1,
    opacity,
  });
}

export function createRoadWorld(
  width: number,
  stopCount: number,
  viewportHeight: number,
  maxHeight: number = Infinity
): RoadWorld {
  const curve = roadCurve(width, viewportHeight, maxHeight);
  const { narrow, compact, fullHeight, pxPerUnit, nearScale, roadHalfGround, zNear, zFar } = curve;
  const { uOfZ, zOfU, groundX, rightOf, centreY, camDepth } = curve;

  const stripMid = narrow ? STRIP_MID_NARROW : STRIP_MID;
  const stripMargin = compact ? STRIP_MARGIN_COMPACT : STRIP_MARGIN;
  /** Pixels per ground unit when looking straight down at the strip. */
  const stripScale = (width - 2 * stripMargin) / STRIP_LENGTH;
  const stripHalf = STRIP_ROAD_HALF / stripScale;
  const stripCameraHeight = pxPerUnit / stripScale;
  const stripCameraZ = STRIP_LINE_Z - (fullHeight / 2 - stripMid) / stripScale;
  const fovDegrees = (2 * Math.atan(fullHeight / 2 / pxPerUnit) * 180) / Math.PI;

  const camera = new PerspectiveCamera(fovDegrees, width / fullHeight, 0.05, 600);
  const fog = new Fog(new Color(PAPER), FOG_NEAR, FOG_FAR);
  const scene = new Scene();
  scene.fog = fog;

  const samples = (stopCount - 1) * SAMPLES_PER_LEG + 1;
  const dashCount = Math.max(0, Math.floor((zFar - zNear - DASH_PERIOD) / DASH_PERIOD));

  const verge = new Mesh(
    dynamicGeometry(samples * 2, stripIndices(samples)),
    flatMaterial(COLOURS.verge)
  );
  const bed = new Mesh(
    dynamicGeometry(samples * 2, stripIndices(samples)),
    flatMaterial(COLOURS.bed)
  );
  const dashes = new Mesh(
    dynamicGeometry(dashCount * 4, quadIndices(dashCount)),
    flatMaterial(COLOURS.dash)
  );
  const travel = new Mesh(
    dynamicGeometry(samples * 2, stripIndices(samples)),
    flatMaterial(COLOURS.ink)
  );

  const shadowMaterial = flatMaterial(COLOURS.ink, SHADOW_OPACITY);
  const shadowGeometry = new CircleGeometry(1, 24);
  const shadows = Array.from({ length: stopCount }, () => {
    const shadow = new Mesh(shadowGeometry, shadowMaterial);
    shadow.rotation.x = -Math.PI / 2;
    return shadow;
  });

  const stemMaterial = new LineBasicMaterial({
    color: new Color(COLOURS.ink),
    transparent: true,
    opacity: STEM_OPACITY,
    depthTest: false,
    fog: false,
  });
  const stemGeometry = new BufferGeometry();
  const stemPosition = new BufferAttribute(new Float32Array(stopCount * 2 * 3), 3);
  stemPosition.setUsage(DynamicDrawUsage);
  stemGeometry.setAttribute("position", stemPosition);
  const stems = new LineSegments(stemGeometry, stemMaterial);

  // Draw order replaces depth testing: flat layers stack the way they are listed.
  [verge, bed, dashes, travel, ...shadows, stems].forEach((object, order) => {
    object.renderOrder = order;
    object.frustumCulled = false;
    scene.add(object);
  });

  /** A slice of the road at depth z, blended with the strip. World x is mirrored below. */
  const frameAt = (z: number, halfGround: number, halfStrip: number, t: number) => {
    const gx = groundX(z);
    const [rx, rz] = rightOf(z);
    const stripX = (uOfZ(z) - 0.5) * STRIP_LENGTH;
    return {
      cx: lerp(gx, stripX, t),
      cz: lerp(z, STRIP_LINE_Z, t),
      lx: lerp(gx - rx * halfGround, stripX, t),
      lz: lerp(z - rz * halfGround, STRIP_LINE_Z + halfStrip, t),
      rx: lerp(gx + rx * halfGround, stripX, t),
      rz: lerp(z + rz * halfGround, STRIP_LINE_Z - halfStrip, t),
    };
  };

  // three looks down -Z with +X on the right; the road's maths has +X on the right of a
  // +Z-facing camera, so every world x is negated when it is written.
  const writeRibbon = (
    mesh: Mesh,
    halfGround: number,
    halfStrip: number,
    extra: number,
    t: number
  ) => {
    const attribute = mesh.geometry.getAttribute("position") as BufferAttribute;
    const out = attribute.array as Float32Array;
    for (let i = 0; i < samples; i += 1) {
      const f = frameAt(zOfU(i / (samples - 1)), halfGround, halfStrip, t);
      const ld = Math.hypot(f.lx - f.cx, f.lz - f.cz) || 1;
      const rd = Math.hypot(f.rx - f.cx, f.rz - f.cz) || 1;
      out.set(
        [
          -(f.lx + ((f.lx - f.cx) / ld) * extra),
          0,
          f.lz + ((f.lz - f.cz) / ld) * extra,
          -(f.rx + ((f.rx - f.cx) / rd) * extra),
          0,
          f.rz + ((f.rz - f.cz) / rd) * extra,
        ],
        i * 6
      );
    }
    attribute.needsUpdate = true;
  };

  const writeDashes = (t: number) => {
    const attribute = dashes.geometry.getAttribute("position") as BufferAttribute;
    const out = attribute.array as Float32Array;
    const half = roadHalfGround * DASH_HALF_SHARE;
    for (let i = 0; i < dashCount; i += 1) {
      const z = zNear + DASH_PERIOD / 2 + i * DASH_PERIOD;
      const a = frameAt(z, half, 1 / stripScale, t);
      const b = frameAt(z + DASH_PERIOD * DASH_FILL, half, 1 / stripScale, t);
      out.set([-a.lx, 0, a.lz, -b.lx, 0, b.lz, -b.rx, 0, b.rz, -a.rx, 0, a.rz], i * 12);
    }
    attribute.needsUpdate = true;
  };

  const placeCamera = (t: number) => {
    const pitch = lerp(curve.pitch, Math.PI / 2, t);
    const y = lerp(1, stripCameraHeight, t);
    const z = lerp(0, stripCameraZ, t);
    camera.position.set(0, y, z);
    camera.up.set(0, Math.cos(pitch), Math.sin(pitch));
    camera.lookAt(0, y - Math.sin(pitch), z + Math.cos(pitch));
    // The open road's optical centre sits below the canvas middle; the shift fades as it flattens.
    const shift = (1 - t) * (centreY - fullHeight / 2);
    camera.setViewOffset(width, fullHeight, 0, -shift, width, fullHeight);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
  };

  const stopPoint = (i: number, t: number) => {
    const u = stopCount > 1 ? i / (stopCount - 1) : 0;
    const z = zOfU(u);
    const scaleAtStop = pxPerUnit / camDepth(z);
    const fullRadius =
      FULL_RADIUS * (STOP_SHRINK_FLOOR + (1 - STOP_SHRINK_FLOOR) * (scaleAtStop / nearScale));
    return {
      x: -lerp(groundX(z), (u - 0.5) * STRIP_LENGTH, t),
      z: lerp(z, STRIP_LINE_Z, t),
      fullRadius,
      shadowRadius: (fullRadius * SHADOW_SHARE) / scaleAtStop,
    };
  };

  const toScreen = (v: Vector3) => {
    v.project(camera);
    return { x: ((v.x + 1) / 2) * width, y: ((1 - v.y) / 2) * fullHeight };
  };

  /** Height of a pin head above the road, in ground units; pins sink onto the strip. */
  const pinLift = (t: number) => (FULL_RADIUS * PIN_LIFT * (1 - t)) / nearScale;
  let lastCollapse = 0;

  return {
    scene,
    camera,
    height: fullHeight,
    update({ collapse, position, open }) {
      const t = clamp(collapse, 0, 1);
      lastCollapse = t;
      placeCamera(t);

      // Fog eases away with the collapse; switching it off in one frame would pop the far end.
      fog.near = lerp(FOG_NEAR, FOG_OFF, t * t);
      fog.far = lerp(FOG_FAR, FOG_OFF * 2, t * t);

      writeRibbon(verge, roadHalfGround, stripHalf, VERGE_PX / lerp(nearScale, stripScale, t), t);
      writeRibbon(bed, roadHalfGround, stripHalf, 0, t);
      writeDashes(t);

      const travelHalfStrip = TRAVEL_HALF_STRIP_PX / stripScale;
      writeRibbon(travel, roadHalfGround * TRAVEL_HALF_SHARE, travelHalfStrip, 0, t);
      const drawn = clamp(Math.floor(position * SAMPLES_PER_LEG) + 1, 0, samples);
      travel.geometry.setDrawRange(0, Math.max(0, drawn - 1) * 6);
      travel.visible = open && drawn > 1;

      const lift = pinLift(t);
      for (let i = 0; i < stopCount; i += 1) {
        const p = stopPoint(i, t);
        stemPosition.setXYZ(i * 2, p.x, 0, p.z);
        stemPosition.setXYZ(i * 2 + 1, p.x, lift, p.z);
        shadows[i].position.set(p.x, 0, p.z);
        shadows[i].scale.setScalar(p.shadowRadius);
        shadows[i].visible = t < FLAT_ENOUGH;
      }
      stemPosition.needsUpdate = true;
      stems.visible = t < FLAT_ENOUGH;
      shadowMaterial.opacity = SHADOW_OPACITY * (1 - t);
      stemMaterial.opacity = STEM_OPACITY * (1 - t);
    },
    stops() {
      const t = lastCollapse;
      const lift = pinLift(t);
      return Array.from({ length: stopCount }, (_, i) => {
        const p = stopPoint(i, t);
        const base = toScreen(new Vector3(p.x, 0, p.z));
        const head = toScreen(new Vector3(p.x, lift, p.z));
        return {
          x: head.x,
          y: head.y,
          baseX: base.x,
          baseY: base.y,
          radius: lerp(p.fullRadius, STRIP_RADIUS, t),
        };
      });
    },
    dispose() {
      [verge, bed, dashes, travel].forEach((mesh) => {
        mesh.geometry.dispose();
        (mesh.material as MeshBasicMaterial).dispose();
      });
      shadowGeometry.dispose();
      shadowMaterial.dispose();
      stemGeometry.dispose();
      stemMaterial.dispose();
    },
  };
}

/** One renderer for the life of the canvas; the world is rebuilt when the layout changes. */
export function createRoadRenderer(
  canvas: HTMLCanvasElement,
  onContextLost: () => void
): WebGLRenderer {
  const renderer = new WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: "low-power",
  });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    onContextLost();
  });
  return renderer;
}
