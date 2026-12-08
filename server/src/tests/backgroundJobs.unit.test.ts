/* eslint-disable @typescript-eslint/no-var-requires */
// Unit tests for the master switch that decides whether this server process runs its background
// jobs (reminders, nudges, the email outbox, scrapers and the other schedulers).
//
// Two server copies can share one database for a short while during a move between hosts. Only one
// of them may run the jobs, or users get every reminder and email twice. The switch must therefore
// default to ON (so a normal deploy and local `npm run dev` behave as before) and turn the jobs off
// only for the exact value `off`.
import assert = require("node:assert/strict");
const { describe, it } = require("node:test");

const { backgroundJobsEnabled } = require("../utils/backgroundJobs");

describe("backgroundJobsEnabled", () => {
  it("is on when the variable is not set", () => {
    assert.equal(backgroundJobsEnabled({}), true);
  });

  it("is off only for the value `off`, in any letter case and with stray spaces", () => {
    assert.equal(backgroundJobsEnabled({ BACKGROUND_JOBS: "off" }), false);
    assert.equal(backgroundJobsEnabled({ BACKGROUND_JOBS: "OFF" }), false);
    assert.equal(backgroundJobsEnabled({ BACKGROUND_JOBS: "  Off " }), false);
  });

  it("stays on for any other value, so a typo cannot silently stop the jobs", () => {
    for (const value of ["on", "true", "false", "0", "disabled", ""]) {
      assert.equal(
        backgroundJobsEnabled({ BACKGROUND_JOBS: value }),
        true,
        `value ${JSON.stringify(value)}`
      );
    }
  });
});
