// ─── Which sports have a published pathway, for the proxy ────────────────────
//
// `/roadmap/[sport]` has to answer an unpublished sport with a real HTTP redirect,
// and only the proxy can: `(marketing)/loading.tsx` starts streaming before the
// page runs, so a `redirect()` thrown from the page or `generateMetadata` is a 200
// plus a meta refresh, which Search Console reports as a Soft 404.
//
// This is not `fetchPublishedPathways`. That one returns `[]` when the API errors,
// which here would mean "nothing is published" and send every sport to the picker
// during an outage. This one returns `null` for "could not tell", and the proxy
// treats that as "let the page decide".

/** The same minute the pathway fetches use, so a Publish shows up here as fast as on the page. */
const CACHE_TTL_MS = 60_000;

/** A proxy sits in front of the render, so a slow API must cost a moment, not a page load. */
const REQUEST_TIMEOUT_MS = 1_500;

interface PublishedSnapshot {
  readonly slugs: ReadonlySet<string>;
  readonly fetchedAt: number;
}

let snapshot: PublishedSnapshot | null = null;

const apiBase = (): string => process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

const normalise = (slug: string): string => slug.trim().toLowerCase();

async function loadPublishedSlugs(): Promise<ReadonlySet<string> | null> {
  try {
    const res = await fetch(`${apiBase()}/pathways/guides`, {
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!res.ok) return null;

    const body: unknown = await res.json();
    const data = (body as { data?: unknown } | null)?.data;
    if (!Array.isArray(data)) return null;

    // Published means what the page means by it: a guide with at least one stage.
    const slugs = data
      .filter((entry): entry is { sportSlug: string; stageCount: number } => {
        const e = entry as { sportSlug?: unknown; stageCount?: unknown };
        return typeof e.sportSlug === "string" && typeof e.stageCount === "number";
      })
      .filter((entry) => entry.stageCount > 0)
      .map((entry) => normalise(entry.sportSlug));
    return new Set(slugs);
  } catch {
    return null;
  }
}

/**
 * Whether `/roadmap/<slug>` has a pathway a parent can read.
 *
 * `true` / `false` are answers. `null` means the API could not be reached or
 * returned something unreadable, and callers must not treat it as "unpublished".
 * A failure is never cached, so the next request tries again.
 */
export async function isPathwayPublished(slug: string): Promise<boolean | null> {
  const now = Date.now();
  if (!snapshot || now - snapshot.fetchedAt >= CACHE_TTL_MS) {
    const slugs = await loadPublishedSlugs();
    if (!slugs) return null;
    snapshot = { slugs, fetchedAt: now };
  }
  return snapshot.slugs.has(normalise(slug));
}

/** Test seam: forget what was cached. */
export function resetPublishedSportsCache(): void {
  snapshot = null;
}
