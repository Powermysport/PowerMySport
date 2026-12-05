import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PathwayRoadPrototype } from "@/modules/pathway/components/PathwayRoadPrototype";

// Dev-only prototype of the roadmap road: full road, stage open, switching stages.
// Throwaway. 404 in production.
export const metadata: Metadata = { title: "Pathway road prototype", robots: { index: false } };

export default function PathwayRoadPrototypePage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <PathwayRoadPrototype />;
}
