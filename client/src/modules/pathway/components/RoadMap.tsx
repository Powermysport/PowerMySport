"use client";

import gsap from "gsap";
import { Fragment, useCallback, useEffect, useLayoutEffect, useRef } from "react";

import type { RoadStage } from "../data/cricketRoadFixture";
import {
  FULL_RADIUS,
  SHORT_VIEWPORT_PX,
  clamp,
  legProgress,
  lerp,
  roadGeometry,
  type RoadGeometry,
} from "../utils/roadGeometry";
import { EASE_IN_OUT, motionTimings } from "../utils/roadMotion";

interface RoadMapProps {
  stages: readonly RoadStage[];
  /** Index of the open stage, or -1 for the full road with nothing open. */
  view: number;
  onSelect: (index: number) => void;
}

interface MotionState {
  /** 0 = full winding road, 1 = flat strip. */
  collapse: number;
  /** Where the travelled line ends, in stop units (0 = first stop). */
  position: number;
  open: boolean;
  view: number;
}

/** Stops are laid out at full size and scaled down, so they move on the GPU. */
const STOP_SIZE = FULL_RADIUS * 2;

/** Collapse value at which labels hop from beside the road to under the strip. */
const LABEL_SWAP_AT = 0.35;
/** How far either side of the swap the labels dip and blur to hide the hop. */
const LABEL_SWAP_WINDOW = 0.15;
const LABEL_DIP_FLOOR = 0.4;
const LABEL_BLUR_PX = 2;
const LABEL_ABOVE_GAP = 10;
const LABEL_BELOW_GAP = 8;
const LABEL_MIN_WIDTH = 60;
/** Only measure the open label once the strip has (nearly) settled, so the morph never reads layout. */
const SETTLED_COLLAPSE = 0.95;
const LABEL_STRIP_PADDING = 6;
const LABEL_MAX_WIDTH = 150;
const NARROW_STRIP_LABEL_WIDTH = 110;

/** Hindi or Punjabi names, or a large system font, can make the open label taller than the strip. */
function openLabelOverflow(
  geometry: RoadGeometry,
  collapse: number,
  openIndex: number,
  label: HTMLElement | null
): number {
  if (!label || openIndex < 0 || collapse < SETTLED_COLLAPSE) return 0;
  const bottom =
    geometry.points[openIndex].y +
    geometry.radius +
    LABEL_BELOW_GAP +
    label.offsetHeight +
    LABEL_STRIP_PADDING;
  return Math.max(0, Math.ceil(bottom - geometry.height));
}

/** 1 at the moment labels swap sides, easing to 0 either side of it. */
function swapProximity(collapse: number): number {
  return clamp(1 - Math.abs(collapse - LABEL_SWAP_AT) / LABEL_SWAP_WINDOW, 0, 1);
}

function labelWidthFor(geometry: RoadGeometry, besideRoad: boolean): number {
  if (besideRoad) {
    // Neighbours sit on opposite sides, so a label may use up to two steps of room,
    // and no more than fits in the side margin once centred on an end stop.
    return Math.round(clamp(2 * geometry.step - 4, LABEL_MIN_WIDTH, 2 * (geometry.margin - 2)));
  }
  if (geometry.narrow) return NARROW_STRIP_LABEL_WIDTH;
  return Math.round(clamp(geometry.step - 10, LABEL_MIN_WIDTH, 2 * (geometry.margin - 2)));
}

/**
 * One value, `collapse`, morphs the road from a winding trail into a flat strip;
 * a second, `position`, walks the travelled line between stops. GSAP tweens the
 * two numbers and `draw` turns them into SVG attributes and transforms, so the
 * stops are real buttons the whole way through and never swap for a second copy.
 */
export function RoadMap({ stages, view, onSelect }: RoadMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const edgeRef = useRef<SVGPathElement>(null);
  const bedRef = useRef<SVGPathElement>(null);
  const centreRef = useRef<SVGPathElement>(null);
  const legRefs = useRef<(SVGPathElement | null)[]>([]);
  const stopRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const labelRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const lastLayout = useRef("");
  const motion = useRef<MotionState>({ collapse: 0, position: 0, open: false, view: -1 });

  const draw = useCallback(() => {
    const container = containerRef.current;
    const svg = svgRef.current;
    if (!container || !svg) return;

    const { collapse, position, open, view: current } = motion.current;
    const width = container.clientWidth;
    const geometry = roadGeometry(width, stages.length, collapse, window.innerHeight);

    svg.setAttribute("width", String(width));
    svg.setAttribute("height", String(geometry.height));

    edgeRef.current?.setAttribute("d", geometry.fullPath);
    edgeRef.current?.setAttribute("stroke-width", String(lerp(30, 18, collapse)));
    bedRef.current?.setAttribute("d", geometry.fullPath);
    bedRef.current?.setAttribute("stroke-width", String(lerp(26, 14, collapse)));
    centreRef.current?.setAttribute("d", geometry.fullPath);
    centreRef.current?.setAttribute("stroke-opacity", String(1 - collapse * 0.6));

    legRefs.current.forEach((leg, i) => {
      if (!leg) return;
      leg.setAttribute("d", geometry.legPaths[i]);
      // Each leg has pathLength=1, so its drawn fraction needs no measuring.
      const done = legProgress(position, i);
      leg.setAttribute("stroke-dasharray", `${done} 2`);
      leg.setAttribute("stroke-opacity", open && done > 0 ? "1" : "0");
      leg.setAttribute("stroke-width", String(lerp(3, 2.5, collapse)));
    });

    const besideRoad = collapse < LABEL_SWAP_AT;
    const proximity = swapProximity(collapse);
    const opacity = 1 - (1 - LABEL_DIP_FLOOR) * proximity;
    const blur = LABEL_BLUR_PX * proximity;
    const labelWidth = labelWidthFor(geometry, besideRoad);
    const scale = geometry.radius / FULL_RADIUS;

    geometry.points.forEach((point, i) => {
      const stop = stopRefs.current[i];
      if (stop) {
        stop.style.transform = `translate(${point.x - FULL_RADIUS}px, ${point.y - FULL_RADIUS}px) scale(${scale})`;
      }

      const label = labelRefs.current[i];
      if (!label) return;
      const above = besideRoad && i % 2 === 0;
      // Keep every label inside the road so an end stop never pushes text off screen.
      const labelX = clamp(point.x - labelWidth / 2, 0, width - labelWidth);
      label.style.transform = above
        ? `translate(${labelX}px, ${point.y - geometry.radius - LABEL_ABOVE_GAP}px) translateY(-100%)`
        : `translate(${labelX}px, ${point.y + geometry.radius + LABEL_BELOW_GAP}px)`;
      if (label.dataset.width !== String(labelWidth)) {
        label.style.width = `${labelWidth}px`;
        label.dataset.width = String(labelWidth);
      }
      const hidden = geometry.narrow && !besideRoad && i !== current;
      label.style.opacity = hidden ? "0" : String(opacity);
      label.style.filter = blur > 0.05 ? `blur(${blur}px)` : "";
    });

    const overflow = openLabelOverflow(
      geometry,
      collapse,
      current,
      labelRefs.current[current] ?? null
    );
    container.style.height = `${geometry.height + overflow}px`;
  }, [stages.length]);

  useLayoutEffect(() => {
    draw();
    const container = containerRef.current;
    if (!container) return;
    const layoutKey = () => `${container.clientWidth}x${window.innerHeight < SHORT_VIEWPORT_PX}`;
    lastLayout.current = layoutKey();
    // `draw` resizes the container's height every frame, so only a width change or a
    // portrait/landscape flip counts.
    const redrawOnLayoutChange = () => {
      const key = layoutKey();
      if (key === lastLayout.current) return;
      lastLayout.current = key;
      draw();
    };
    const observer = new ResizeObserver(redrawOnLayoutChange);
    observer.observe(container);
    window.addEventListener("resize", redrawOnLayoutChange);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", redrawOnLayoutChange);
    };
  }, [draw]);

  useEffect(() => {
    const state = motion.current;
    const open = view >= 0;
    const wasOpen = state.open;
    const timings = motionTimings();

    // Starting from the full road: the travelled line begins at the first stop. Reopening
    // mid-close keeps the line where it is rather than snapping it back.
    if (open && state.collapse === 0) state.position = 0;
    state.open = open;
    state.view = view;

    const timeline = gsap.timeline({ onUpdate: draw });
    timeline.to(state, { collapse: open ? 1 : 0, duration: timings.morph, ease: EASE_IN_OUT }, 0);
    timeline.to(
      state,
      {
        position: open ? view : 0,
        duration: wasOpen ? timings.walk : timings.morph,
        ease: EASE_IN_OUT,
      },
      0
    );
    timeline.call(draw, undefined, 0);
    return () => {
      timeline.kill();
    };
  }, [view, draw]);

  return (
    <div
      ref={containerRef}
      className="relative w-full"
      role="group"
      aria-label="Cricket pathway stages"
    >
      <svg ref={svgRef} aria-hidden className="absolute inset-0 block overflow-visible">
        <path ref={edgeRef} fill="none" stroke="#e1dcd3" strokeLinecap="round" />
        <path ref={bedRef} fill="none" stroke="#efe7da" strokeLinecap="round" />
        <path ref={centreRef} fill="none" stroke="#a8a5a0" strokeWidth={2} strokeDasharray="7 7" />
        {stages.slice(0, -1).map((stage, i) => (
          <path
            key={stage.name}
            ref={(node) => {
              legRefs.current[i] = node;
            }}
            pathLength={1}
            fill="none"
            stroke="#1c1b1a"
          />
        ))}
      </svg>

      {stages.map((stage, i) => {
        const isOpen = i === view;
        const isAhead = view >= 0 && i > view;
        return (
          <Fragment key={stage.name}>
            <button
              ref={(node) => {
                stopRefs.current[i] = node;
              }}
              type="button"
              onClick={() => onSelect(i)}
              aria-label={`Stage ${i + 1}: ${stage.name}, ages ${stage.ageRange}`}
              aria-current={isOpen ? "step" : undefined}
              style={{ width: STOP_SIZE, height: STOP_SIZE }}
              className="group absolute left-0 top-0 rounded-full p-0 before:absolute before:-inset-2 before:content-[''] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo-600"
            >
              <span
                className={`font-editorial flex h-full w-full items-center justify-center rounded-full border-2 text-[1.375rem] transition-colors ${
                  isOpen
                    ? "border-ink bg-ink text-paper"
                    : isAhead
                      ? "border-ink-ash bg-paper text-ink-body group-hover:bg-paper-deep"
                      : "border-ink bg-paper text-ink group-hover:bg-paper-deep"
                }`}
              >
                {i + 1}
              </span>
            </button>
            <span
              ref={(node) => {
                labelRefs.current[i] = node;
              }}
              aria-hidden
              className="pointer-events-none absolute left-0 top-0 text-center leading-tight"
            >
              <span className="font-editorial text-ink block text-[0.875rem] tracking-tight [overflow-wrap:anywhere] min-[600px]:text-[1.0625rem]">
                {stage.name}
              </span>
              <span className="text-ink-muted text-xs">Ages {stage.ageRange}</span>
            </span>
          </Fragment>
        );
      })}
    </div>
  );
}
