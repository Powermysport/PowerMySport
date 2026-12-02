import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { OpportunityBrowser } from "@/modules/opportunities/components/OpportunityBrowser";
import {
  CATEGORIES,
  FIXTURE_KEYS,
  TODAY,
  fixtureFor,
  type FixtureKey,
} from "@/modules/opportunities/data/worstCase";

// Dev-only: renders the real /scholarships list from fixtures so the layout can
// be broken on purpose. ?data=demo|worst|empty|one|many. 404 in production.
export const metadata: Metadata = { title: "Break UI: scholarships", robots: { index: false } };

const LABELS: Record<FixtureKey, string> = {
  demo: "Demo data",
  worst: "Worst case",
  empty: "Empty",
  one: "One",
  many: "1,000 rows",
};

export default async function BreakUiScholarshipsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (process.env.NODE_ENV === "production") notFound();

  const { data } = await searchParams;
  const active: FixtureKey = FIXTURE_KEYS.find((key) => key === data) ?? "demo";
  const items = fixtureFor(active);

  return (
    <div className="bg-paper min-h-screen pb-24">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <OpportunityBrowser
          // A fresh state per fixture, as a real navigation would give.
          key={active}
          track="scholarship"
          items={items}
          sports={["tennis", "chess"]}
          categories={CATEGORIES}
          today={TODAY}
        />
      </div>

      <nav
        aria-label="Fixture"
        className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 gap-1 rounded-lg bg-neutral-200 p-1 font-sans text-xs shadow"
      >
        {FIXTURE_KEYS.map((key) => (
          <a
            key={key}
            href={`?data=${key}`}
            aria-current={key === active ? "true" : undefined}
            className={`whitespace-nowrap rounded-md px-3 py-1.5 ${
              key === active ? "bg-white font-semibold text-black shadow-sm" : "text-neutral-600"
            }`}
          >
            {LABELS[key]}
          </a>
        ))}
      </nav>
    </div>
  );
}
