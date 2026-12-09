// The API rate limiter counts per client IP. The Next.js apps render pages on the same machine and
// call the API at its public URL, so every one of those server-side calls arrives from the machine's
// own IP and shares a single counter. API_RATE_LIMIT_SKIP_IPS lists IPs that bypass the limiter so a
// real per-visitor limit can be applied without throttling page renders for everyone at once.
import assert = require("node:assert/strict");
const { describe, it } = require("node:test");

// Redis must be off before the module loads: security.ts imports the shared client.
process.env.REDIS_ENABLED = "false";
const { isRateLimitExempt, apiRateLimitMiddleware } = require("../middleware/security");

describe("isRateLimitExempt", () => {
  it("is false when the list is unset or empty", () => {
    assert.equal(isRateLimitExempt("15.252.224.188", undefined), false);
    assert.equal(isRateLimitExempt("15.252.224.188", ""), false);
    assert.equal(isRateLimitExempt("15.252.224.188", " , ,"), false);
  });

  it("matches an exact IP from a comma-separated list, ignoring spaces", () => {
    const list = "15.252.224.188, 172.18.0.1";
    assert.equal(isRateLimitExempt("15.252.224.188", list), true);
    assert.equal(isRateLimitExempt("172.18.0.1", list), true);
  });

  it("does not match a different or merely similar IP", () => {
    const list = "15.252.224.188";
    assert.equal(isRateLimitExempt("15.252.224.18", list), false);
    assert.equal(isRateLimitExempt("115.252.224.188", list), false);
    assert.equal(isRateLimitExempt("203.0.113.9", list), false);
  });

  it("treats an IPv4-mapped IPv6 address as the plain IPv4 address", () => {
    assert.equal(isRateLimitExempt("::ffff:15.252.224.188", "15.252.224.188"), true);
  });

  it("is false when the request has no IP", () => {
    assert.equal(isRateLimitExempt(undefined, "15.252.224.188"), false);
    assert.equal(isRateLimitExempt("unknown", "15.252.224.188"), false);
  });
});

describe("apiRateLimitMiddleware with a skip list", () => {
  const run = (ip: string) => {
    const headers: Record<string, string> = {};
    let nextCalls = 0;
    const req = { path: "/api/sports", ip };
    const res = {
      setHeader: (k: string, v: string) => {
        headers[k] = v;
      },
      status: () => res,
      json: () => res,
    };
    apiRateLimitMiddleware(req, res, () => {
      nextCalls += 1;
    });
    return { nextCalls, headers };
  };

  it("lets a listed IP straight through, synchronously and without counting", () => {
    process.env.API_RATE_LIMIT_SKIP_IPS = "15.252.224.188";
    const { nextCalls, headers } = run("15.252.224.188");
    assert.equal(nextCalls, 1, "next() must run before any Redis round trip");
    assert.deepEqual(headers, {});
  });

  it("does not let an unlisted IP skip the limiter", () => {
    process.env.API_RATE_LIMIT_SKIP_IPS = "15.252.224.188";
    const { nextCalls } = run("203.0.113.9");
    assert.equal(nextCalls, 0, "an unlisted IP goes through the async Redis path");
  });
});
