/**
 * Geometry for the pathway road: a winding road of N stops that flattens into a
 * straight strip. One number, `collapse` (0 = full winding road, 1 = flat strip),
 * drives every measurement, so a single tween animates the whole morph.
 *
 * Pure on purpose: the component only turns these numbers into attributes.
 */

export interface RoadPoint {
  readonly x: number;
  readonly y: number;
}

export interface RoadGeometry {
  readonly height: number;
  readonly radius: number;
  readonly margin: number;
  readonly step: number;
  /** True on a phone-width road, where the strip is shorter and shows one label. */
  readonly narrow: boolean;
  /** True when the road itself is phone-width (not merely short): side margins shrink and labels fit between neighbours. */
  readonly compact: boolean;
  readonly points: readonly RoadPoint[];
  /** The whole road as one path. */
  readonly fullPath: string;
  /** One path per leg, so a leg can be drawn in as it is travelled. */
  readonly legPaths: readonly string[];
}

/** Below this road width (or a short viewport) the strip keeps only the open stage's label, so it can be shorter. */
export const NARROW_PX = 600;

const FULL_HEIGHT = 400;
const STRIP_HEIGHT = 120;
const STRIP_HEIGHT_NARROW = 92;
const FULL_MID = 200;
const STRIP_MID = 30;
const STRIP_MID_NARROW = 24;
const FULL_AMPLITUDE = 105;
/** Phones: a shorter winding road so the labels under it fit on one screen. */
const FULL_HEIGHT_NARROW = 340;
const FULL_MID_NARROW = 170;
const FULL_AMPLITUDE_NARROW = 85;
/** Side margins hold half a label, so the first and last labels never overflow the road. */
export const FULL_MARGIN = 72;
export const STRIP_MARGIN = 64;
/** Phone-width roads give the stops more room: labels are sized to fit between neighbours instead. */
export const FULL_MARGIN_COMPACT = 44;
export const STRIP_MARGIN_COMPACT = 24;
export const FULL_RADIUS = 23;
const STRIP_RADIUS = 15;
/** How far each curve handle reaches along its leg. Half the leg gives a smooth S. */
const HANDLE_REACH = 0.5;

export function lerp(from: number, to: number, t: number): number {
  return from + (to - from) * t;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function legPath(from: RoadPoint, to: RoadPoint): string {
  const reach = (to.x - from.x) * HANDLE_REACH;
  return `M${from.x} ${from.y} C${from.x + reach} ${from.y} ${to.x - reach} ${to.y} ${to.x} ${to.y}`;
}

/** A phone held sideways: the strip must leave most of the screen for content. */
export const SHORT_VIEWPORT_PX = 500;

export function roadGeometry(
  width: number,
  stopCount: number,
  collapse: number,
  viewportHeight: number = Infinity
): RoadGeometry {
  const t = clamp(collapse, 0, 1);
  const compact = width < NARROW_PX;
  const narrow = compact || viewportHeight < SHORT_VIEWPORT_PX;
  const height = lerp(
    narrow ? FULL_HEIGHT_NARROW : FULL_HEIGHT,
    narrow ? STRIP_HEIGHT_NARROW : STRIP_HEIGHT,
    t
  );
  const mid = lerp(narrow ? FULL_MID_NARROW : FULL_MID, narrow ? STRIP_MID_NARROW : STRIP_MID, t);
  const amplitude = (narrow ? FULL_AMPLITUDE_NARROW : FULL_AMPLITUDE) * (1 - t);
  const margin = lerp(
    compact ? FULL_MARGIN_COMPACT : FULL_MARGIN,
    compact ? STRIP_MARGIN_COMPACT : STRIP_MARGIN,
    t
  );
  const step = stopCount > 1 ? (width - 2 * margin) / (stopCount - 1) : 0;

  const points: RoadPoint[] = Array.from({ length: stopCount }, (_, i) => ({
    x: margin + i * step,
    y: mid + (i % 2 === 1 ? amplitude : -amplitude),
  }));

  const legPaths = points.slice(0, -1).map((from, i) => legPath(from, points[i + 1]));
  const fullPath = legPaths
    .map((leg, i) => (i === 0 ? leg : leg.replace(/^M[\d.\-]+ [\d.\-]+ /, "")))
    .join(" ");

  return {
    height,
    radius: lerp(FULL_RADIUS, STRIP_RADIUS, t),
    margin,
    step,
    narrow,
    compact,
    points,
    fullPath,
    legPaths,
  };
}

/** Fraction of leg `i` that has been travelled when the marker sits at `position`. */
export function legProgress(position: number, legIndex: number): number {
  return clamp(position - legIndex, 0, 1);
}
