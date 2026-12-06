import type { Ref } from "react";

import type { RoadStage } from "../data/cricketRoadFixture";

interface RoadPreviewCardProps {
  stage: RoadStage;
  index: number;
  total: number;
  visible: boolean;
  /** The road positions the card (left, top, transform-origin) beside the hovered stop. */
  ref: Ref<HTMLElement>;
}

/**
 * A look inside a stage before opening it, shown right beside the hovered or focused stop and
 * floating above the labels, so the eye never leaves the pin. It grows out of the pin's side
 * (the road sets its transform-origin). Mouse screens only: a phone has no hover, and the
 * stop's own label already names the stage for a screen reader.
 */
export function RoadPreviewCard({ stage, index, total, visible, ref }: RoadPreviewCardProps) {
  return (
    <aside
      ref={ref}
      aria-hidden
      className={`border-hairline bg-paper pointer-events-none absolute left-0 top-0 z-30 hidden w-[16rem] rounded-lg border p-4 shadow-[0_8px_24px_-12px_rgba(28,27,26,0.35)] transition-[opacity,transform] duration-150 ease-out [@media(hover:hover)_and_(min-width:1024px)]:block ${
        visible ? "scale-100 opacity-100" : "scale-95 opacity-0"
      }`}
    >
      <p className="text-ink-muted text-xs">
        Stage {index + 1} of {total} · Ages {stage.ageRange}
      </p>
      <p className="font-editorial text-ink mt-1 text-xl">{stage.name}</p>
      <ul className="border-hairline mt-2 space-y-1 border-t pt-2">
        {stage.highlights.map((line) => (
          <li key={line} className="text-ink-body text-[0.8125rem] leading-snug">
            {line}
          </li>
        ))}
      </ul>
    </aside>
  );
}
