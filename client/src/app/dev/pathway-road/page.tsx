import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PathwayRoadPrototype } from "@/modules/pathway/components/PathwayRoadPrototype";

// Dev-only prototype of the roadmap road: full road, stage open, switching stages.
// Throwaway. 404 in production unless SHOW_PATHWAY_ROAD_PROTOTYPE=true is set for the
// build, so a reviewer can open it on their phone. Never indexed or linked either way.
export const metadata: Metadata = {
  title: "Pathway road prototype",
  robots: { index: false, follow: false },
};

const isVisible =
  process.env.NODE_ENV !== "production" || process.env.SHOW_PATHWAY_ROAD_PROTOTYPE === "true";

export default function PathwayRoadPrototypePage() {
  if (!isVisible) notFound();
  return <PathwayRoadPrototype />;
}
