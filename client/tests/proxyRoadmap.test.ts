import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { isPathwayPublished } = vi.hoisted(() => ({ isPathwayPublished: vi.fn() }));

vi.mock("../src/modules/pathway/services/publishedSports", () => ({ isPathwayPublished }));

import { proxy } from "../src/proxy";

const get = (path: string) => proxy(new NextRequest(`https://powermysport.com${path}`));

beforeEach(() => isPathwayPublished.mockReset());

// The page cannot do this itself: `(marketing)/loading.tsx` starts streaming before the page
// runs, so a redirect thrown from it is a 200 plus a meta refresh, which Search Console
// reports as a Soft 404. Only the proxy, which runs before rendering, can send a real 307.
describe("proxy on /roadmap/[sport]", () => {
  it("sends a listed sport with no published pathway to the picker with a real 307", async () => {
    isPathwayPublished.mockResolvedValue(false);

    const res = await get("/roadmap/hockey");

    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("https://powermysport.com/roadmap");
  });

  it.each(["table-tennis", "badminton", "basketball", "Hockey"])("redirects %s too", async (s) => {
    isPathwayPublished.mockResolvedValue(false);

    expect((await get(`/roadmap/${s}`)).status).toBe(307);
  });

  it("lets a published pathway through", async () => {
    isPathwayPublished.mockResolvedValue(true);

    const res = await get("/roadmap/tennis");

    expect(res.status).toBe(200);
    expect(res.headers.get("location")).toBeNull();
  });

  it("fails open when it cannot tell, rather than redirecting every sport", async () => {
    isPathwayPublished.mockResolvedValue(null);

    const res = await get("/roadmap/tennis");

    expect(res.status).toBe(200);
    expect(res.headers.get("location")).toBeNull();
  });

  it("leaves a slug that is not a sport to the page, which 404s it", async () => {
    isPathwayPublished.mockResolvedValue(false);

    const res = await get("/roadmap/kabaddi-xyz");

    expect(res.status).toBe(200);
    expect(isPathwayPublished).not.toHaveBeenCalled();
  });

  it("does not touch a nested path under a sport", async () => {
    const res = await get("/roadmap/hockey/anything");

    expect(res.status).toBe(200);
    expect(isPathwayPublished).not.toHaveBeenCalled();
  });
});
