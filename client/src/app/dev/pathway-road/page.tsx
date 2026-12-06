import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";

import { PathwayRoadPrototype } from "@/modules/pathway/components/PathwayRoadPrototype";

// Dev-only prototype of the roadmap road: full road, stage open, switching stages.
// Throwaway. 404 in production unless SHOW_PATHWAY_ROAD_PROTOTYPE=true is set, so a reviewer
// can open it on their phone. The flag is read on every request, so changing it needs no
// rebuild. Never indexed or linked either way.
export const metadata: Metadata = {
  title: "Pathway road prototype",
  robots: { index: false, follow: false },
};

const isVisible = () =>
  process.env.NODE_ENV !== "production" || process.env.SHOW_PATHWAY_ROAD_PROTOTYPE === "true";

interface PageProps {
  searchParams: Promise<{ engine?: string }>;
}

// `?engine=svg` shows the SVG road instead of the three.js one, for comparing the two.
export default async function PathwayRoadPrototypePage({ searchParams }: PageProps) {
  // Opts out of prerendering, so the flag is read per request instead of frozen at build time.
  await connection();
  if (!isVisible()) notFound();
  const { engine } = await searchParams;
  return (
    <>
      {/* Stands in for the site header (h-16) the real page sits under, so the fit is honest. */}
      <div className="bg-ink text-paper flex h-16 items-center px-6 text-sm">
        Site header placeholder (dev only)
      </div>
      <PathwayRoadPrototype engine={engine === "svg" ? "svg" : "three"} />
    </>
  );
}
