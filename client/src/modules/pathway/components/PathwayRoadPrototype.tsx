"use client";

import gsap from "gsap";
import { useEffect, useRef, useState } from "react";

import { CRICKET_ROAD_STAGES } from "../data/cricketRoadFixture";
import { EASE_MORPH, EASE_OUT, motionTimings } from "../utils/roadMotion";
import { RoadMap } from "./RoadMap";
import { RoadStageContent } from "./RoadStageContent";

type MockupState = 1 | 2 | 3;

const STATE_BUTTONS: readonly { state: MockupState; label: string }[] = [
  { state: 1, label: "1 Full road" },
  { state: 2, label: "2 Stage open" },
  { state: 3, label: "3 Switch stage" },
];

const STAGE_COUNT = CRICKET_ROAD_STAGES.length;
/** Matches the hero's `pt-6`, which the open and close tweens animate. */
const HERO_PADDING_TOP = 24;
/** Breathing room kept under the full road, so it never touches the bottom of the screen. */
const ROAD_BOTTOM_GAP = 16;

/** Big previous/next targets at the end of a stage, for thumbs that miss the small strip stops. */
function StageStepper({ index, onSelect }: { index: number; onSelect: (index: number) => void }) {
  const previous = CRICKET_ROAD_STAGES[index - 1];
  const next = CRICKET_ROAD_STAGES[index + 1];
  const buttonClass =
    "border-hairline text-ink hover:bg-paper-deep flex min-h-14 flex-1 flex-col justify-center rounded-lg border px-4 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600";
  return (
    <nav aria-label="Move between stages" className="mt-10 flex gap-3">
      {previous ? (
        <button type="button" onClick={() => onSelect(index - 1)} className={buttonClass}>
          <span className="text-ink-muted text-xs">Previous · Stage {index}</span>
          <span className="font-editorial text-base">{previous.name}</span>
        </button>
      ) : (
        <span className="flex-1" />
      )}
      {next ? (
        <button
          type="button"
          onClick={() => onSelect(index + 1)}
          className={`${buttonClass} text-right`}
        >
          <span className="text-ink-muted text-xs">Next · Stage {index + 2}</span>
          <span className="font-editorial text-base">{next.name}</span>
        </button>
      ) : (
        <span className="flex-1" />
      )}
    </nav>
  );
}

/**
 * Throwaway prototype of the roadmap reader at /dev/pathway-road.
 *
 * State 1: a winding road with six clickable stops and nothing open.
 * State 2: a stop is chosen, the road shrinks into a sticky strip, the stage fades in under it.
 * State 3: another stop is chosen from the strip, the content slides in the direction of travel.
 */
export function PathwayRoadPrototype({ engine = "three" }: { engine?: "three" | "svg" }) {
  const [view, setView] = useState(-1);
  const [shown, setShown] = useState(0);
  const [mockupState, setMockupState] = useState<MockupState>(1);
  const [roadMaxHeight, setRoadMaxHeight] = useState(Infinity);
  // Only the full road is locked to one screen; an open stage scrolls the page as usual.
  const isFullRoad = view === -1;
  const rootRef = useRef<HTMLDivElement>(null);
  const heroRef = useRef<HTMLElement>(null);
  const heroInnerRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const previousView = useRef(-1);

  const select = (index: number) => {
    if (index === view) return;
    if (view === -1) setShown(index);
    setMockupState(view === -1 ? 2 : 3);
    setView(index);
  };

  const showFullRoad = () => {
    setView(-1);
    setMockupState(1);
  };

  const handleStateButton = (state: MockupState) => {
    if (state === 1) return showFullRoad();
    if (state === 2) return select(0);
    select(view === -1 ? 0 : (view + 1) % STAGE_COUNT);
  };

  // The full road gets whatever screen is left under the heading. The heading's natural height
  // is read from its inner block, which the open/close tweens never touch.
  useEffect(() => {
    const root = rootRef.current;
    const heroInner = heroInnerRef.current;
    if (!root || !heroInner) return;
    // Measured from the screen, not the root, because the root only has a fixed height while
    // the full road is showing.
    const measure = () => {
      const top = root.getBoundingClientRect().top + window.scrollY;
      const available = window.innerHeight - top - HERO_PADDING_TOP - heroInner.offsetHeight;
      setRoadMaxHeight(Math.floor(available - ROAD_BOTTOM_GAP));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(heroInner);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  useEffect(() => {
    const hero = heroRef.current;
    const panel = panelRef.current;
    const content = contentRef.current;
    if (!hero || !panel || !content) return;

    const previous = previousView.current;
    previousView.current = view;
    if (previous === view) return;

    const timings = motionTimings();

    if (view === -1) {
      // Closing: the content fades first, then its space is given back.
      gsap.to(panel, {
        opacity: 0,
        duration: timings.panelHide,
        ease: EASE_OUT,
        onComplete: () => {
          gsap.set(panel, { height: 0 });
        },
      });
      gsap.to(hero, {
        height: "auto",
        paddingTop: HERO_PADDING_TOP,
        opacity: 1,
        duration: timings.heroCollapse,
        delay: timings.panelHide / 2,
        ease: EASE_MORPH,
      });
      window.scrollTo({ top: 0 });
    } else if (previous === -1) {
      // Opening: the heading collapses while the road morphs; the content only fades in.
      gsap.set(content, { x: 0, opacity: 1 });
      gsap.set(panel, { height: "auto" });
      gsap.to(hero, {
        height: 0,
        paddingTop: 0,
        opacity: 0,
        duration: timings.heroCollapse,
        ease: EASE_MORPH,
      });
      gsap.fromTo(
        panel,
        { opacity: 0 },
        { opacity: 1, duration: timings.panelFade, delay: timings.panelDelay, ease: EASE_OUT }
      );
      window.scrollTo({ top: 0 });
    } else {
      // Switching: old content leaves toward where you came from, new content arrives from ahead.
      const direction = view > previous ? 1 : -1;
      gsap.to(content, {
        x: -timings.slidePx * direction,
        opacity: 0,
        duration: timings.swapOut,
        ease: EASE_OUT,
        onComplete: () => {
          setShown(view);
          window.scrollTo({ top: 0 });
          gsap.fromTo(
            content,
            { x: timings.slidePx * direction, opacity: 0 },
            { x: 0, opacity: 1, duration: timings.swapIn, ease: EASE_OUT }
          );
        },
      });
    }

    return () => {
      gsap.killTweensOf([hero, panel, content]);
    };
  }, [view]);

  const announcement =
    view >= 0 ? `Stage ${view + 1} of ${STAGE_COUNT}: ${CRICKET_ROAD_STAGES[view].name}` : "";

  return (
    // With the full road showing, the page is exactly one screen tall (below the site header) so
    // it has no scrollbar: the heading takes what it needs and the road fits the rest. An open
    // stage scrolls the page as usual.
    <div
      ref={rootRef}
      className={`bg-paper flex min-h-[calc(100dvh-var(--page-header-height,4rem))] flex-col ${
        isFullRoad ? "h-[calc(100dvh-var(--page-header-height,4rem))] overflow-hidden" : "pb-24"
      }`}
    >
      <div className="mx-auto flex min-h-0 w-[min(80rem,100%-2rem)] flex-1 flex-col">
        <section ref={heroRef} className="shrink-0 overflow-hidden pt-6">
          <div ref={heroInnerRef}>
            <p className="text-ink-muted text-[0.8125rem] font-medium">
              Cricket pathway · for parents
            </p>
            <h1 className="font-editorial text-ink mb-1.5 mt-1.5 text-[clamp(1.5rem,4.2vw,2.75rem)] font-light leading-[1.08] sm:mb-2">
              Understand. Question. Observe. Decide. Act.
            </h1>
            <p className="text-ink-body max-w-[40em] text-sm sm:text-base">
              Six stages from a first bat to what comes after. Choose a stop to open that stage.
            </p>
          </div>
        </section>

        <div
          className={`bg-paper sticky top-0 z-30 shrink-0 border-b transition-colors ${
            view >= 0 ? "border-hairline" : "border-transparent"
          }`}
        >
          <RoadMap
            stages={CRICKET_ROAD_STAGES}
            view={view}
            onSelect={select}
            engine={engine}
            maxHeight={roadMaxHeight}
          />
        </div>

        {/* Announces only the stage name, so a screen reader is not read a whole page per switch. */}
        <p className="sr-only" role="status">
          {announcement}
        </p>

        <div ref={panelRef} style={{ height: 0, opacity: 0 }} className="overflow-hidden">
          <div ref={contentRef} className="mx-auto max-w-[45rem] pb-10 pt-7">
            <RoadStageContent index={shown} />
            <StageStepper index={shown} onSelect={select} />
          </div>
        </div>
      </div>

      <div
        role="group"
        aria-label="Mockup state controls"
        className="bg-ink fixed bottom-4 right-4 z-40 flex items-center gap-1.5 rounded-xl p-2"
      >
        <span className="text-ink-ash pl-2 pr-1.5 text-[0.6875rem]">Jump to</span>
        {STATE_BUTTONS.map(({ state, label }) => (
          <button
            key={state}
            type="button"
            aria-pressed={mockupState === state}
            onClick={() => handleStateButton(state)}
            className={`rounded-md border px-2.5 py-1.5 text-xs font-medium ${
              mockupState === state
                ? "border-paper bg-paper text-ink"
                : "text-paper border-ink-body hover:border-paper"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
