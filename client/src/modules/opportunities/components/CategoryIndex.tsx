"use client";

import { useEffect, useState } from "react";

/** Fixed locale, so the server and the browser print the same string. */
const COUNT_FORMAT = new Intl.NumberFormat("en-IN");

export interface CategoryLink {
  /** The id of the section heading's `<section>` target, without the `#`. */
  id: string;
  label: string;
  count: number;
}

/**
 * A "where am I, where can I jump" index for a long grouped list. It is
 * navigation, not a filter: every category stays on the page, and a click only
 * scrolls to it. On a wide screen it sits beside the list and follows the
 * scroll; on a phone it is a single scrolling row above the list.
 */
export function CategoryIndex({ label, links }: { label: string; links: CategoryLink[] }) {
  const [activeId, setActiveId] = useState<string | null>(null);

  // The category whose section crosses a band near the top of the screen is the
  // one being read. Sections are tall, so one is nearly always inside it.
  useEffect(() => {
    const targets = links
      .map((link) => document.getElementById(link.id))
      .filter((node): node is HTMLElement => node !== null);
    if (targets.length === 0 || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((entry) => entry.isIntersecting);
        if (visible.length === 0) return;
        // Several can cross the band at once; the highest on the page wins.
        visible.sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        setActiveId(visible[0]!.target.id);
      },
      { rootMargin: "-20% 0px -65% 0px" }
    );
    for (const node of targets) observer.observe(node);
    return () => observer.disconnect();
  }, [links]);

  return (
    <nav aria-label={label} className="lg:sticky lg:top-24 lg:self-start">
      <p className="text-ink-muted mb-3 hidden text-sm lg:block">On this page</p>
      {/* Wraps on a phone rather than scrolling sideways, so every category is in view. */}
      <ul className="flex flex-wrap gap-x-6 lg:flex-col lg:gap-x-0">
        {links.map((link) => {
          const current = link.id === activeId;
          return (
            <li key={link.id}>
              <a
                href={`#${link.id}`}
                aria-current={current ? "location" : undefined}
                className={`focus-visible:ring-ink flex items-baseline justify-between gap-4 whitespace-nowrap border-b-2 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 lg:border-b-0 lg:border-l-2 lg:py-2.5 lg:pl-4 ${
                  current
                    ? "border-ink text-ink font-medium"
                    : "text-ink-body hover:text-ink border-transparent"
                }`}
              >
                <span>{link.label}</span>
                <span className="text-ink-muted text-xs tabular-nums">
                  {COUNT_FORMAT.format(link.count)}
                </span>
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
