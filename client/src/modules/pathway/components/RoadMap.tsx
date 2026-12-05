"use client";

import gsap from "gsap";
import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

import type { RoadStage } from "../data/cricketRoadFixture";
import { useRoadWorld } from "../hooks/useRoadWorld";
import {
  FULL_RADIUS,
  SHORT_VIEWPORT_PX,
  clamp,
  legProgress,
  lerp,
  roadGeometry,
  type RoadGeometry,
} from "../utils/roadGeometry";
import { EASE_MORPH, motionTimings } from "../utils/roadMotion";

interface RoadMapProps {
  stages: readonly RoadStage[];
  /** Index of the open stage, or -1 for the full road with nothing open. */
  view: number;
  onSelect: (index: number) => void;
  /**
   * "three" draws the road in WebGL (loaded on demand, SVG until it is ready and if it fails);
   * "svg" never loads three.js.
   */
  engine?: "three" | "svg";
}

/** What is drawing the road right now. */
type Renderer = "loading" | "three" | "svg";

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
  const stop = geometry.stops[openIndex];
  const bottom = stop.y + stop.radius + LABEL_BELOW_GAP + label.offsetHeight + LABEL_STRIP_PADDING;
  return Math.max(0, Math.ceil(bottom - geometry.height));
}

/** 1 at the moment labels swap sides, easing to 0 either side of it. */
function swapProximity(collapse: number): number {
  return clamp(1 - Math.abs(collapse - LABEL_SWAP_AT) / LABEL_SWAP_WINDOW, 0, 1);
}

/** Beside the road a label takes the room between its stop and the edge, on the outer side. */
function besideLabelWidth(room: number): number {
  return Math.round(clamp(room, LABEL_MIN_WIDTH, LABEL_MAX_WIDTH));
}

/** Under the strip each label has its own step of room; a phone shows only the open one. */
function stripLabelWidth(geometry: RoadGeometry): number {
  if (geometry.narrow) return NARROW_STRIP_LABEL_WIDTH;
  return Math.round(
    clamp(geometry.stripStep - 10, LABEL_MIN_WIDTH, 2 * (geometry.stripMargin - 2))
  );
}

/**
 * One value, `collapse`, morphs the road from a winding trail into a flat strip;
 * a second, `position`, walks the travelled line between stops. GSAP tweens the
 * two numbers and `draw` turns them into SVG attributes and transforms, so the
 * stops are real buttons the whole way through and never swap for a second copy.
 */
export function RoadMap({ stages, view, onSelect, engine = "three" }: RoadMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const edgeRef = useRef<SVGPathElement>(null);
  const bedRef = useRef<SVGPathElement>(null);
  const dashRef = useRef<SVGPathElement>(null);
  const groundRef = useRef<SVGRectElement>(null);
  const groundGradientRef = useRef<SVGLinearGradientElement>(null);
  const roadGradientRef = useRef<SVGLinearGradientElement>(null);
  const shadowRefs = useRef<(SVGEllipseElement | null)[]>([]);
  const stemRefs = useRef<(SVGLineElement | null)[]>([]);
  const legRefs = useRef<(SVGPathElement | null)[]>([]);
  const stopRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const labelRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const lastLayout = useRef("");
  const motion = useRef<MotionState>({ collapse: 0, position: 0, open: false, view: -1 });
  const canvasWrapRef = useRef<HTMLDivElement>(null);
  const [renderer, setRenderer] = useState<Renderer>(engine === "three" ? "loading" : "svg");
  const { canvasRef, render } = useRoadWorld({
    enabled: engine === "three" && renderer !== "svg",
    stopCount: stages.length,
    onReady: useCallback(() => setRenderer("three"), []),
    onFail: useCallback(() => setRenderer("svg"), []),
  });

  const draw = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    const svg = svgRef.current;

    const { collapse, position, open, view: current } = motion.current;
    const width = container.clientWidth;
    const geometry = roadGeometry(width, stages.length, collapse, window.innerHeight);

    svg?.setAttribute("width", String(width));
    svg?.setAttribute("height", String(geometry.height));

    // With three.js drawing, the pins and labels follow where the camera put each stop.
    const projected = render(width, window.innerHeight, { collapse, position, open });
    const stops = projected
      ? geometry.stops.map((stop, i) => ({ ...stop, ...projected[i] }))
      : geometry.stops;
    if (canvasWrapRef.current) canvasWrapRef.current.style.height = `${geometry.height}px`;

    edgeRef.current?.setAttribute("d", geometry.edgePath);
    bedRef.current?.setAttribute("d", geometry.bedPath);
    dashRef.current?.setAttribute("d", geometry.dashPath);
    dashRef.current?.setAttribute("fill-opacity", String(1 - collapse * 0.5));

    // Ground fades out as the road flattens; the road's shading follows the strip it becomes.
    const horizon = Math.max(0, geometry.horizonY);
    groundRef.current?.setAttribute("y", String(horizon));
    groundRef.current?.setAttribute("width", String(width));
    groundRef.current?.setAttribute("height", String(Math.max(0, geometry.height - horizon)));
    groundRef.current?.setAttribute("opacity", String(1 - collapse));
    groundGradientRef.current?.setAttribute("y1", String(geometry.horizonY));
    groundGradientRef.current?.setAttribute("y2", String(geometry.height));
    roadGradientRef.current?.setAttribute("y1", String(lerp(geometry.farY, 0, collapse)));
    roadGradientRef.current?.setAttribute("y2", String(lerp(geometry.nearY, 60, collapse)));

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
    const stripWidth = stripLabelWidth(geometry);

    stops.forEach((point, i) => {
      const stop = stopRefs.current[i];
      if (stop) {
        const scale = point.radius / FULL_RADIUS;
        stop.style.transform = `translate(${point.x - FULL_RADIUS}px, ${point.y - FULL_RADIUS}px) scale(${scale})`;
      }

      const shadow = shadowRefs.current[i];
      if (shadow) {
        shadow.setAttribute("cx", String(point.x));
        shadow.setAttribute("cy", String(point.baseY));
        shadow.setAttribute("rx", String(point.radius * 0.95));
        shadow.setAttribute("ry", String(point.radius * 0.3));
        shadow.setAttribute("opacity", String(1 - collapse));
      }
      const stem = stemRefs.current[i];
      if (stem) {
        stem.setAttribute("x1", String(point.x));
        stem.setAttribute("x2", String(point.x));
        stem.setAttribute("y1", String(point.y + point.radius));
        stem.setAttribute("y2", String(point.baseY));
        stem.setAttribute("opacity", String(1 - collapse));
      }

      const label = labelRefs.current[i];
      if (!label) return;
      const labelWidth = besideRoad ? besideLabelWidth(point.room) : stripWidth;
      if (besideRoad) {
        // Beside the road, on its outer side, centred on the stop's height.
        const onRight = point.side === "right";
        const labelX = onRight
          ? point.x + point.radius + LABEL_BELOW_GAP
          : point.x - point.radius - LABEL_BELOW_GAP - labelWidth;
        label.style.transform = `translate(${clamp(labelX, 0, width - labelWidth)}px, ${point.y}px) translateY(-50%)`;
        label.style.textAlign = onRight ? "left" : "right";
      } else {
        // Under the strip, kept inside the road so an end stop never pushes text off screen.
        const labelX = clamp(point.x - labelWidth / 2, 0, width - labelWidth);
        label.style.transform = `translate(${labelX}px, ${point.y + point.radius + LABEL_BELOW_GAP}px)`;
        label.style.textAlign = "center";
      }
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
  }, [stages.length, render]);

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
  }, [draw, renderer]);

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
    timeline.to(state, { collapse: open ? 1 : 0, duration: timings.morph, ease: EASE_MORPH }, 0);
    timeline.to(
      state,
      {
        position: open ? view : 0,
        duration: wasOpen ? timings.walk : timings.morph,
        ease: EASE_MORPH,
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
      {engine === "three" && renderer !== "svg" ? (
        <div
          ref={canvasWrapRef}
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 overflow-hidden"
        >
          <canvas ref={canvasRef} className="block" />
        </div>
      ) : null}
      {renderer !== "three" ? (
        <svg ref={svgRef} aria-hidden className="absolute inset-0 block overflow-visible">
          <defs>
            <linearGradient
              ref={groundGradientRef}
              id="road-ground"
              gradientUnits="userSpaceOnUse"
              x1="0"
              x2="0"
            >
              <stop offset="0" stopColor="#d9cfbc" stopOpacity="0" />
              <stop offset="1" stopColor="#d9cfbc" stopOpacity="0.55" />
            </linearGradient>
            <linearGradient
              ref={roadGradientRef}
              id="road-bed"
              gradientUnits="userSpaceOnUse"
              x1="0"
              x2="0"
            >
              <stop offset="0" stopColor="#e9e2d4" />
              <stop offset="1" stopColor="#bdb19b" />
            </linearGradient>
          </defs>
          <rect ref={groundRef} x="0" fill="url(#road-ground)" />
          <path ref={edgeRef} fill="#d2c8b5" fillOpacity="0.9" />
          <path ref={bedRef} fill="url(#road-bed)" />
          <path ref={dashRef} fill="#fbf8f1" />
          {stages.slice(0, -1).map((stage, i) => (
            <path
              key={stage.name}
              ref={(node) => {
                legRefs.current[i] = node;
              }}
              pathLength={1}
              fill="none"
              stroke="#1c1b1a"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
          {stages.map((stage, i) => (
            <g key={`pin-${stage.name}`}>
              <ellipse
                ref={(node) => {
                  shadowRefs.current[i] = node;
                }}
                fill="#1c1b1a"
                fillOpacity="0.2"
              />
              <line
                ref={(node) => {
                  stemRefs.current[i] = node;
                }}
                stroke="#1c1b1a"
                strokeWidth="1.5"
                strokeOpacity="0.55"
              />
            </g>
          ))}
        </svg>
      ) : null}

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
