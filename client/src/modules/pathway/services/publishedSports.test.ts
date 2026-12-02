import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { isPathwayPublished, resetPublishedSportsCache } from "./publishedSports";

const listResponse = (data: Array<{ sportSlug: string; stageCount: number }>) =>
  new Response(JSON.stringify({ success: true, data }), { status: 200 });

const fetchMock = vi.fn();

beforeEach(() => {
  resetPublishedSportsCache();
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("isPathwayPublished", () => {
  it("is true for a sport with stages and false for one that is not listed", async () => {
    fetchMock.mockResolvedValue(listResponse([{ sportSlug: "tennis", stageCount: 6 }]));

    expect(await isPathwayPublished("tennis")).toBe(true);
    expect(await isPathwayPublished("hockey")).toBe(false);
  });

  it("treats a listed sport with no stages as unpublished, like the page does", async () => {
    fetchMock.mockResolvedValue(listResponse([{ sportSlug: "badminton", stageCount: 0 }]));

    expect(await isPathwayPublished("badminton")).toBe(false);
  });

  it("matches the slug case-insensitively", async () => {
    fetchMock.mockResolvedValue(listResponse([{ sportSlug: "table-tennis", stageCount: 3 }]));

    expect(await isPathwayPublished("  Table-Tennis ")).toBe(true);
  });

  it("answers from memory instead of asking the API for every request", async () => {
    fetchMock.mockResolvedValue(listResponse([{ sportSlug: "tennis", stageCount: 6 }]));

    await isPathwayPublished("tennis");
    await isPathwayPublished("hockey");
    await isPathwayPublished("chess");

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("asks again once the cached answer is a minute old", async () => {
    vi.useFakeTimers();
    fetchMock.mockResolvedValue(listResponse([{ sportSlug: "tennis", stageCount: 6 }]));

    await isPathwayPublished("tennis");
    vi.advanceTimersByTime(61_000);
    await isPathwayPublished("tennis");

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  // The whole point of failing open: an API outage must read as "unknown", never as
  // "nothing is published", or every sport would redirect to the picker.
  it("returns null, not false, when the API errors", async () => {
    fetchMock.mockResolvedValue(new Response("nope", { status: 500 }));

    expect(await isPathwayPublished("tennis")).toBeNull();
  });

  it("returns null when the request throws or times out", async () => {
    fetchMock.mockRejectedValue(new Error("network down"));

    expect(await isPathwayPublished("tennis")).toBeNull();
  });

  it("returns null for a malformed body", async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ success: true }), { status: 200 }));

    expect(await isPathwayPublished("tennis")).toBeNull();
  });

  it("does not remember a failure, so the next request retries", async () => {
    fetchMock.mockRejectedValueOnce(new Error("blip"));
    fetchMock.mockResolvedValueOnce(listResponse([{ sportSlug: "tennis", stageCount: 6 }]));

    expect(await isPathwayPublished("tennis")).toBeNull();
    expect(await isPathwayPublished("tennis")).toBe(true);
  });
});
