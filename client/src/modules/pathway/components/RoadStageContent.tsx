"use client";

import Link from "next/link";
import { useState } from "react";

import {
  CRICKET_ROAD_STAGES,
  STAGE_ONE_ACTIONS,
  STAGE_ONE_CHOICES,
  STAGE_ONE_FACTS,
  STAGE_ONE_SIGNALS,
  STAGE_ONE_WORRIES,
} from "../data/cricketRoadFixture";
import { PRESS_BUTTON, PRESS_WIDE } from "../utils/pressFeedback";

const LABEL = "mb-2.5 text-xs font-medium text-ink-muted";

function Heading({ index }: { index: number }) {
  const stage = CRICKET_ROAD_STAGES[index];
  return (
    <>
      <p className="text-ink-muted text-[0.8125rem] font-medium">
        Stage {index + 1} of {CRICKET_ROAD_STAGES.length} · Cricket pathway
      </p>
      <h2 className="font-editorial text-ink mb-1.5 mt-1 text-[clamp(2rem,5vw,2.9rem)] font-light leading-[1.05]">
        {stage.name}
      </h2>
      <p className="font-editorial text-ink mb-3 text-[1.375rem] font-light italic">
        {stage.coreQuestion}
      </p>
      <p className="text-ink-body max-w-[34rem]">{stage.overview}</p>
    </>
  );
}

function Placeholder() {
  return (
    <div className="border-hairline text-ink-muted mt-6 border-t pt-5 text-sm">
      We are still writing this stage. Stage 1 shows the layout it will have.
      {[90, 75, 82, 60].map((width) => (
        <span
          key={width}
          className="bg-paper-deep my-2.5 block h-2.5 rounded-[5px]"
          style={{ width: `${width}%` }}
        />
      ))}
    </div>
  );
}

function StageOneBody() {
  const [picked, setPicked] = useState(0);
  return (
    <>
      {/* A list on a phone, where three columns leave each fact about 90px to wrap in. */}
      <dl className="border-hairline divide-hairline mt-[18px] grid grid-cols-1 divide-y border-y sm:grid-cols-3 sm:divide-y-0">
        {STAGE_ONE_FACTS.map((fact, i) => (
          <div
            key={fact.value}
            className={`flex items-baseline justify-between gap-4 py-2.5 sm:block sm:py-3 sm:pr-3 ${
              i > 0 ? "border-hairline sm:border-l sm:pl-3.5" : ""
            }`}
          >
            <dt className="font-editorial text-ink text-2xl font-light leading-[1.1] sm:text-[1.75rem]">
              {fact.value}
            </dt>
            <dd className="text-ink-muted text-right text-xs sm:text-left">{fact.caption}</dd>
          </div>
        ))}
      </dl>

      <section className="pb-5 pt-6" aria-labelledby="do-now">
        <h3 id="do-now" className={LABEL}>
          Where is your child right now? Tap the closest one.
        </h3>
        <div className="mb-3 flex flex-wrap gap-2">
          {STAGE_ONE_ACTIONS.map((item, i) => (
            <button
              key={item.when}
              type="button"
              aria-pressed={i === picked}
              onClick={() => setPicked(i)}
              className={`rounded-md border px-3 py-1.5 text-[0.8125rem] font-medium ${PRESS_BUTTON} ${
                i === picked
                  ? "border-ink bg-ink text-paper"
                  : "border-hairline text-ink-body hover:border-ink"
              }`}
            >
              {item.when}
            </button>
          ))}
        </div>
        <p
          key={picked}
          className="disclosure-in font-editorial text-ink mb-3.5 min-h-[60px] text-[1.4375rem] leading-[1.3]"
        >
          {STAGE_ONE_ACTIONS[picked].action}
        </p>
        <Link
          href="/booking"
          className={`inline-block rounded-md bg-indigo-600 px-[18px] py-[11px] text-[0.9375rem] font-medium text-white hover:bg-indigo-700 ${PRESS_WIDE}`}
        >
          Find trial sessions near you
        </Link>
      </section>

      <section className="border-hairline border-t py-5" aria-labelledby="watch-for">
        <h3 id="watch-for" className={LABEL}>
          What to watch for
        </h3>
        <ul className="grid gap-x-6 sm:grid-cols-2">
          {STAGE_ONE_SIGNALS.map((signal) => (
            <li key={signal.title} className="border-hairline border-b py-2.5">
              <span className="text-ink block text-sm font-medium">{signal.title}</span>
              <span className="text-ink-muted text-[0.8125rem]">{signal.detail}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="border-hairline border-t py-5" aria-labelledby="worries">
        <h3 id="worries" className={LABEL}>
          What you may be worried about
        </h3>
        {STAGE_ONE_WORRIES.map((worry) => (
          <details key={worry.question} className="border-hairline disclosure-in group border-b">
            <summary className="text-ink flex cursor-pointer list-none items-center justify-between gap-3 py-3 text-[0.9375rem] font-medium [&::-webkit-details-marker]:hidden">
              {worry.question}
              <span
                aria-hidden
                className="text-ink-muted text-xl font-normal leading-none group-open:hidden"
              >
                +
              </span>
              <span
                aria-hidden
                className="text-ink-muted hidden text-xl font-normal leading-none group-open:inline"
              >
                {"−"}
              </span>
            </summary>
            <p className="mb-3 max-w-[34rem] text-[0.9375rem]">{worry.answer}</p>
          </details>
        ))}
      </section>

      <section className="border-hairline border-t py-5" aria-labelledby="fork">
        <h3 id="fork" className={LABEL}>
          Three choices coming up
        </h3>
        <ul className="grid gap-3 sm:grid-cols-3">
          {STAGE_ONE_CHOICES.map((choice) => (
            <li key={choice.title} className="bg-paper-deep rounded-xl p-3.5">
              <span className="font-editorial text-ink mb-1.5 block text-[1.1875rem] leading-tight">
                {choice.title}
              </span>
              <span className="text-sm">{choice.detail}</span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

export function RoadStageContent({ index }: { index: number }) {
  return (
    <article>
      <Heading index={index} />
      {index === 0 ? <StageOneBody /> : <Placeholder />}
    </article>
  );
}
