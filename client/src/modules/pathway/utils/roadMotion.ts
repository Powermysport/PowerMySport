import gsap from "gsap";
import { CustomEase } from "gsap/CustomEase";

/**
 * Easings and timings for the pathway road, in one place so the road and the page
 * around it always agree.
 *
 * The built-in power eases are weaker than a UI wants, so the two curves below are
 * the strong ones: `roadOut` for anything entering or leaving, `roadInOut` for
 * movement that stays on screen (the road morphing, the marker walking).
 */

export const EASE_OUT = "roadOut";
export const EASE_IN_OUT = "roadInOut";
/** Gentler than roadInOut: the road and the heading move together over a long distance. */
export const EASE_MORPH = "roadMorph";

// Registered once, in the browser only: CustomEase reads `window` when it registers.
if (typeof window !== "undefined") {
  gsap.registerPlugin(CustomEase);
  CustomEase.create(EASE_OUT, "0.23, 1, 0.32, 1");
  CustomEase.create(EASE_IN_OUT, "0.77, 0, 0.175, 1");
  CustomEase.create(EASE_MORPH, "0.65, 0, 0.25, 1");
}

export interface MotionTimings {
  /** Road morphing between the winding trail and the flat strip. */
  readonly morph: number;
  /** Marker walking from one stop to another along the strip. */
  readonly walk: number;
  /** Intro heading collapsing away (or coming back). */
  readonly heroCollapse: number;
  readonly panelFade: number;
  /** How long after the morph starts the stage content begins to fade in. */
  readonly panelDelay: number;
  readonly panelHide: number;
  /** Old content leaving, then new content arriving, when switching stage. */
  readonly swapOut: number;
  readonly swapIn: number;
  /** Sideways travel of a content swap. Zero under reduced motion. */
  readonly slidePx: number;
}

const STANDARD: MotionTimings = {
  morph: 0.7,
  walk: 0.3,
  heroCollapse: 0.7,
  panelFade: 0.3,
  panelDelay: 0.35,
  panelHide: 0.15,
  swapOut: 0.1,
  swapIn: 0.22,
  slidePx: 20,
};

/**
 * Reduced motion means gentler, not none: the road and heading snap into place, but
 * the content still fades so a change is never a hard cut with nothing to see.
 */
const REDUCED: MotionTimings = {
  morph: 0,
  walk: 0,
  heroCollapse: 0,
  panelFade: 0.15,
  panelDelay: 0,
  panelHide: 0.1,
  swapOut: 0.075,
  swapIn: 0.15,
  slidePx: 0,
};

export function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function motionTimings(): MotionTimings {
  return prefersReducedMotion() ? REDUCED : STANDARD;
}
