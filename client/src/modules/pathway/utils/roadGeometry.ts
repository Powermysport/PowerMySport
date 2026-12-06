/**
 * Geometry for the pathway road: a real perspective camera looking down a winding road
 * laid on the ground. Stage 1 is near the viewer, the last stage is far towards the
 * horizon. `collapse` (0 = 3D road, 1 = flat strip) morphs every point, so one tween
 * animates the whole change.
 *
 * Only the road lies on the ground. Stops are upright pins standing on it and labels are
 * flat text, so everything stays readable and tappable. The camera is projected here
 * rather than with CSS 3D for that reason.
 *
 * Pure on purpose: the component only turns these numbers into attributes.
 */

export interface RoadStop {
  readonly x: number;
  /** Centre of the pin head, already lifted off the ground. */
  readonly y: number;
  /** Where the pin touches the road. */
  readonly baseY: number;
  /** Pin head radius at this depth, blended towards the strip size. */
  readonly radius: number;
  /** Which side of the road the label sits on while the road is open. */
  readonly side: "left" | "right";
  /** Horizontal room for that label, from its anchor to the edge of the road area. */
  readonly room: number;
  /** Where the label starts (right side) or ends (left side): clear of the pin and of the road beside it. */
  readonly labelAnchor: number;
  /** How far the label sits above (negative) or below the pin's height, to stay close to it. */
  readonly labelDy: number;
}

export interface RoadGeometry {
  readonly height: number;
  /** True on a phone-width road, where the strip is shorter and shows one label. */
  readonly narrow: boolean;
  /** True when the road itself is phone-width (not merely short). */
  readonly compact: boolean;
  /** Where the strip's first and last stops sit from the sides, and the gap between them. */
  readonly stripMargin: number;
  readonly stripStep: number;
  /** Screen y of the horizon, and of the road's nearest and farthest stops (for gradients). */
  readonly horizonY: number;
  readonly nearY: number;
  readonly farY: number;
  readonly stops: readonly RoadStop[];
  /** The road surface and its slightly wider verge, as filled shapes. */
  readonly edgePath: string;
  readonly bedPath: string;
  /** The centre-line dashes, each foreshortened with distance. */
  readonly dashPath: string;
  /** One path per leg, so a leg can be drawn in as it is travelled. */
  readonly legPaths: readonly string[];
}

/** Below this road width (or a short viewport) the strip keeps only the open stage's label, so it can be shorter. */
export const NARROW_PX = 600;
/** A phone held sideways: the strip must leave most of the screen for content. */
export const SHORT_VIEWPORT_PX = 500;

const FULL_HEIGHT = 560;
const FULL_HEIGHT_NARROW = 400;
const FULL_HEIGHT_FLOOR = 320;
export const STRIP_HEIGHT = 120;
export const STRIP_HEIGHT_NARROW = 92;
export const STRIP_MID = 30;
export const STRIP_MID_NARROW = 24;
export const STRIP_MARGIN = 64;
export const STRIP_MARGIN_COMPACT = 24;
export const STRIP_ROAD_HALF = 7;

export const FULL_RADIUS = 23;
export const STRIP_RADIUS = 15;
/** Far pins shrink with distance but never below this share, so they stay easy to tap. */
export const STOP_SHRINK_FLOOR = 0.62;
/** How high a pin head floats above the road, in head radii. */
export const PIN_LIFT = 1.7;

/** Where the nearest and farthest contact points sit, from the bottom and top of the road area. */
const NEAR_FROM_BOTTOM = 26;
const FAR_FROM_TOP = 50;

/** Camera: pitched down this far (radians), one unit above the ground, focal length 1. */
const PITCH = 0.5;
const SIN = Math.sin(PITCH);
const COS = Math.cos(PITCH);
/** Screen heights (focal 1, y down) of the nearest and farthest stop; the horizon is at -tan(PITCH). */
const RAW_Y_NEAR = 0.2;
const RAW_Y_FAR = -0.4;

/** Road half-width in pixels at the nearest stop, and how much wider the verge is. */
const ROAD_HALF = 36;
const ROAD_HALF_NARROW = 27;
const VERGE_PX = 3;
/** Sideways swing at the nearest stop, as a share of width (capped on wide screens). */
const SWING_SHARE = 0.27;
const SWING_SHARE_COMPACT = 0.2;
const SWING_MAX = 330;
/** Bends per road, and how much the sway grows with distance so far bends stay visible. */
const BEND_CYCLES = 1.1;
const SWAY_GROWTH = 0.6;
export const LABEL_GAP = 8;
/** Half the height of a label (name, ages, one-line question): the road is checked this far above and below its centre. */
const LABEL_HALF_HEIGHT = 40;
const LABEL_HALF_HEIGHT_NARROW = 30;
/** A label may slide off its pin's height by up to this much, in steps, to sit closer to the pin. */
const LABEL_SHIFT_MAX = 84;
const LABEL_SHIFT_STEP = 6;
/** Each px of slide costs this many px of distance from the pin, so the label only moves for a real gain. */
const LABEL_SHIFT_COST = 0.4;
/** `LABEL_HALF_HEIGHT` is an upper bound, so a label may nominally poke this far past the road area. */
const LABEL_BOUNDS_SLACK = 12;

export const SAMPLES_PER_LEG = 14;
/** Centre-line dashes are evenly spaced on the ground, in ground units. */
export const DASH_PERIOD = 0.2;
export const DASH_FILL = 0.5;
export const DASH_HALF_SHARE = 0.05;
const TANGENT_STEP = 0.01;

export function lerp(from: number, to: number, t: number): number {
  return from + (to - from) * t;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

type Vec = readonly [number, number];

const camDepth = (z: number): number => SIN + z * COS;
const rawY = (z: number): number => (COS - z * SIN) / camDepth(z);
/** Ground depth that appears at a given raw screen height. */
const depthAtRawY = (y: number): number => (COS - y * SIN) / (y * COS + SIN);

const Z_NEAR = depthAtRawY(RAW_Y_NEAR);
const Z_FAR = depthAtRawY(RAW_Y_FAR);
const HORIZON_RAW_Y = -Math.tan(PITCH);

function toPath(path: readonly Vec[]): string {
  return path.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
}

interface Frame {
  readonly c: Vec;
  readonly l: Vec;
  readonly r: Vec;
}

/** The camera fit and the curve the road follows, shared by the SVG and the three.js renderers. */
export function roadCurve(
  width: number,
  viewportHeight: number = Infinity,
  maxHeight: number = Infinity
) {
  const compact = width < NARROW_PX;
  const narrow = compact || viewportHeight < SHORT_VIEWPORT_PX;
  const idealHeight = narrow ? FULL_HEIGHT_NARROW : FULL_HEIGHT;
  // A page that must fit its screen caps the road, but never below what stops can breathe in.
  const fullHeight = Math.round(clamp(maxHeight, FULL_HEIGHT_FLOOR, idealHeight));

  // Camera fitted to the road area: one scale maps focal-1 units to pixels.
  const nearPx = fullHeight - NEAR_FROM_BOTTOM;
  const farPx = FAR_FROM_TOP;
  const pxPerUnit = (nearPx - farPx) / (RAW_Y_NEAR - RAW_Y_FAR);
  const cx = width / 2;
  const nearScale = pxPerUnit / camDepth(Z_NEAR);
  const swing = Math.min(width * (compact ? SWING_SHARE_COMPACT : SWING_SHARE), SWING_MAX);
  const sway = swing / nearScale;
  const roadHalfGround = (narrow ? ROAD_HALF_NARROW : ROAD_HALF) / nearScale;

  const uOfZ = (z: number) => (RAW_Y_NEAR - rawY(z)) / (RAW_Y_NEAR - RAW_Y_FAR);
  const zOfU = (u: number) => depthAtRawY(lerp(RAW_Y_NEAR, RAW_Y_FAR, u));
  const groundX = (z: number) =>
    -sway * Math.pow(z / Z_NEAR, SWAY_GROWTH) * Math.cos(2 * Math.PI * BEND_CYCLES * uOfZ(z));
  /** Ground-plane right-hand direction of the road at depth z. */
  const rightOf = (z: number): Vec => {
    const dx = groundX(z + TANGENT_STEP) - groundX(z - TANGENT_STEP);
    const len = Math.hypot(dx, 2 * TANGENT_STEP) || 1;
    return [(2 * TANGENT_STEP) / len, -dx / len];
  };
  return {
    compact,
    narrow,
    fullHeight,
    nearPx,
    farPx,
    pxPerUnit,
    cx,
    nearScale,
    roadHalfGround,
    uOfZ,
    zOfU,
    groundX,
    rightOf,
    camDepth,
    zNear: Z_NEAR,
    zFar: Z_FAR,
    pitch: PITCH,
    /** Screen y (px) of the camera's optical centre when the road is fully open. */
    centreY: nearPx - pxPerUnit * RAW_Y_NEAR,
  };
}

export function roadGeometry(
  width: number,
  stopCount: number,
  collapse: number,
  viewportHeight: number = Infinity,
  maxHeight: number = Infinity
): RoadGeometry {
  const t = clamp(collapse, 0, 1);
  const curve = roadCurve(width, viewportHeight, maxHeight);
  const { compact, narrow, fullHeight, nearPx, farPx, pxPerUnit, cx, nearScale, roadHalfGround } =
    curve;
  const { uOfZ, zOfU, groundX, rightOf } = curve;

  const height = lerp(fullHeight, narrow ? STRIP_HEIGHT_NARROW : STRIP_HEIGHT, t);
  const stripMid = narrow ? STRIP_MID_NARROW : STRIP_MID;
  const stripMargin = compact ? STRIP_MARGIN_COMPACT : STRIP_MARGIN;
  const stripStep = stopCount > 1 ? (width - 2 * stripMargin) / (stopCount - 1) : 0;
  const stripX = (u: number) => stripMargin + u * (width - 2 * stripMargin);

  const project = (gx: number, z: number): Vec => [
    cx + (pxPerUnit / camDepth(z)) * gx,
    nearPx - pxPerUnit * (RAW_Y_NEAR - rawY(z)),
  ];
  const scaleAt = (z: number) => pxPerUnit / camDepth(z);

  const frameAt = (z: number, halfGround: number, stripHalf: number): Frame => {
    const u = uOfZ(z);
    const gx = groundX(z);
    const [rx, rz] = rightOf(z);
    const fullC = project(gx, z);
    const fullL = project(gx - rx * halfGround, z - rz * halfGround);
    const fullR = project(gx + rx * halfGround, z + rz * halfGround);
    const sx = stripX(u);
    const blend = (full: Vec, sy: number): Vec => [lerp(full[0], sx, t), lerp(full[1], sy, t)];
    return {
      c: blend(fullC, stripMid),
      l: blend(fullL, stripMid - stripHalf),
      r: blend(fullR, stripMid + stripHalf),
    };
  };

  const total = (stopCount - 1) * SAMPLES_PER_LEG;
  const frames = Array.from({ length: total + 1 }, (_, i) =>
    frameAt(zOfU(i / total), roadHalfGround, STRIP_ROAD_HALF)
  );

  const grow = (from: Vec, to: Vec, extra: number): Vec => {
    const dx = to[0] - from[0];
    const dy = to[1] - from[1];
    const len = Math.hypot(dx, dy) || 1;
    return [to[0] + (dx / len) * extra, to[1] + (dy / len) * extra];
  };
  const ribbon = (extra: number): string => {
    const left = frames.map((f) => grow(f.c, f.l, extra));
    const right = frames.map((f) => grow(f.c, f.r, extra)).reverse();
    return `${toPath([...left, ...right])} Z`;
  };

  const dashes: string[] = [];
  for (let z = Z_NEAR + DASH_PERIOD / 2; z + DASH_PERIOD * DASH_FILL < Z_FAR; z += DASH_PERIOD) {
    const a = frameAt(z, roadHalfGround * DASH_HALF_SHARE, 1);
    const b = frameAt(z + DASH_PERIOD * DASH_FILL, roadHalfGround * DASH_HALF_SHARE, 1);
    dashes.push(`${toPath([a.l, b.l, b.r, a.r])} Z`);
  }

  const legPaths = Array.from({ length: stopCount - 1 }, (_, leg) =>
    toPath(frames.slice(leg * SAMPLES_PER_LEG, (leg + 1) * SAMPLES_PER_LEG + 1).map((f) => f.c))
  );

  const placedLabels: { side: "left" | "right"; centreY: number }[] = [];
  const stops: RoadStop[] = Array.from({ length: stopCount }, (_, i) => {
    const u = stopCount > 1 ? i / (stopCount - 1) : 0;
    const z = zOfU(u);
    const [fullX, fullBaseY] = project(groundX(z), z);
    const fullRadius =
      FULL_RADIUS * (STOP_SHRINK_FLOOR + (1 - STOP_SHRINK_FLOOR) * (scaleAt(z) / nearScale));
    const radius = lerp(fullRadius, STRIP_RADIUS, t);
    const x = lerp(fullX, stripX(u), t);
    const baseY = lerp(fullBaseY, stripMid, t);
    const lift = fullRadius * PIN_LIFT * (1 - t);
    // Labels go on the outer side of the bend the pin sits on.
    const offCentre = fullX - cx;
    const side =
      Math.abs(offCentre) < 6 ? (i % 2 === 0 ? "right" : "left") : offCentre < 0 ? "left" : "right";
    // The label starts past the pin and past whatever part of the road runs beside it. Where the
    // road runs flat past a pin, the road beside the label's whole height reaches far sideways,
    // so the label may slide up or down a little to find a spot that sits close to the pin.
    const pinY = baseY - lift;
    const pinEdge = side === "right" ? x + radius : x - radius;
    const half = narrow ? LABEL_HALF_HEIGHT_NARROW : LABEL_HALF_HEIGHT;
    const anchorFor = (centreY: number) => {
      let roadEdge = side === "right" ? -Infinity : Infinity;
      for (const f of frames) {
        for (const p of [f.l, f.r]) {
          if (Math.abs(p[1] - centreY) > half) continue;
          roadEdge = side === "right" ? Math.max(roadEdge, p[0]) : Math.min(roadEdge, p[0]);
        }
      }
      return side === "right"
        ? Math.max(pinEdge, roadEdge + VERGE_PX) + LABEL_GAP
        : Math.min(pinEdge, roadEdge - VERGE_PX) - LABEL_GAP;
    };
    // Distance from the pin, plus a small cost for moving the label off the pin's height.
    const cost = (anchor: number, dy: number) =>
      Math.abs(anchor - pinEdge) + LABEL_SHIFT_COST * Math.abs(dy);
    // A label must not land on one already placed on the same side, which includes its own
    // resting spot if an earlier label has slid onto it.
    // It also has to stay inside the road area, never riding up into the heading above it.
    const clashes = (centreY: number) =>
      centreY - half < -LABEL_BOUNDS_SLACK ||
      centreY + half > height + LABEL_BOUNDS_SLACK ||
      placedLabels.some(
        (other) => other.side === side && Math.abs(other.centreY - centreY) < 2 * half + 4
      );
    let labelDy = 0;
    let labelAnchor = anchorFor(pinY);
    let bestCost = clashes(pinY) ? Infinity : cost(labelAnchor, 0);
    for (let step = 1; step * LABEL_SHIFT_STEP <= LABEL_SHIFT_MAX; step++) {
      for (const direction of [-1, 1]) {
        const dy = direction * step * LABEL_SHIFT_STEP;
        if (clashes(pinY + dy)) continue;
        const anchor = anchorFor(pinY + dy);
        const candidateCost = cost(anchor, dy);
        if (candidateCost < bestCost) {
          bestCost = candidateCost;
          labelDy = dy;
          labelAnchor = anchor;
        }
      }
    }
    placedLabels.push({ side, centreY: pinY + labelDy });
    const room = side === "right" ? width - labelAnchor : labelAnchor;
    return { x, y: pinY, baseY, radius, side, room, labelAnchor, labelDy };
  });

  return {
    height,
    narrow,
    compact,
    stripMargin,
    stripStep,
    horizonY: nearPx - pxPerUnit * (RAW_Y_NEAR - HORIZON_RAW_Y),
    nearY: nearPx,
    farY: farPx,
    stops,
    edgePath: ribbon(VERGE_PX),
    bedPath: ribbon(0),
    dashPath: dashes.join(" "),
    legPaths,
  };
}

/** Fraction of leg `i` that has been travelled when the marker sits at `position`. */
export function legProgress(position: number, legIndex: number): number {
  return clamp(position - legIndex, 0, 1);
}
