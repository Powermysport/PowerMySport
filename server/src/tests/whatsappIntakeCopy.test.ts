// The intake's module graph loads the app's config, which refuses to start without these.
process.env.JWT_SECRET = "test-secret-test-secret-test-secret-1234567890";
process.env.REDIS_ENABLED = "false";

import assert = require("node:assert/strict");
const { describe, it } = require("node:test");

const { INTAKE_COPY } = require("../shared/services/whatsappIntakeCopy");
const { acknowledgement, questionFor } = require("../shared/services/whatsappAdaptiveIntake");
const { runInLanguage } = require("../shared/services/whatsappLanguage");

const DEVANAGARI = /[ऀ-ॿ]/;
const GURMUKHI = /[਀-੿]/;
const SCRIPT = { hi: DEVANAGARI, pa: GURMUKHI } as const;
type Language = "en" | "hi" | "pa";
const OTHERS = ["hi", "pa"] as const;

/** Every piece of text in an object, however deep, with the path it sits at. */
const texts = (value: unknown, path = ""): Array<[string, string]> => {
  if (typeof value === "string") return [[path, value]];
  if (typeof value === "function") return [];
  if (value && typeof value === "object")
    return Object.entries(value as Record<string, unknown>).flatMap(([k, v]) =>
      texts(v, path ? `${path}.${k}` : k)
    );
  return [];
};

describe("the intake copy in English, Hindi and Punjabi", () => {
  it("has the same lines in every language", () => {
    const keys = (language: Language) => texts(INTAKE_COPY[language]).map(([path]) => path);
    for (const language of OTHERS) {
      assert.deepEqual(keys(language), keys("en"), `${language} has the same keys as English`);
    }
  });

  it("writes every Hindi and Punjabi line in its own script", () => {
    for (const language of OTHERS) {
      for (const [path, text] of texts(INTAKE_COPY[language])) {
        assert.match(text, SCRIPT[language], `${language} ${path}: ${text}`);
      }
    }
  });

  it("keeps buttons within 20 characters", () => {
    for (const language of ["en", ...OTHERS] as Language[]) {
      const copy = INTAKE_COPY[language];
      const buttons = [copy.yes, copy.change, copy.skip, ...Object.values(copy.taps)] as string[];
      for (const title of buttons) {
        assert.ok(title.length <= 20, `${language} "${title}" is ${title.length}`);
      }
    }
  });

  it("gives the same keys for every detail label and answer", () => {
    for (const language of OTHERS) {
      assert.deepEqual(
        Object.keys(INTAKE_COPY[language].labels).sort(),
        Object.keys(INTAKE_COPY.en.labels).sort()
      );
      assert.deepEqual(
        Object.keys(INTAKE_COPY[language].display).sort(),
        Object.keys(INTAKE_COPY.en.display).sort()
      );
    }
  });

  it("puts the reference and 24 hours in the acknowledgement in each language", () => {
    const en = acknowledgement("PMS-ABC12", "coaching");
    assert.match(en, /PMS-ABC12/);
    assert.match(en, /within 24 hours/);
    const hi = runInLanguage("hi", () => acknowledgement("PMS-ABC12", "coaching")) as string;
    assert.match(hi, /PMS-ABC12/);
    assert.match(hi, /24 घंटे/);
    const pa = runInLanguage("pa", () => acknowledgement("PMS-ABC12", "coaching")) as string;
    assert.match(pa, /PMS-ABC12/);
    assert.match(pa, /24 ਘੰਟਿਆਂ/);
  });

  it("joins the example places with the word of the parent's language", () => {
    assert.match(questionFor("coaching", "area", "Pune"), /Kothrud or Baner/);
    assert.match(
      runInLanguage("hi", () => questionFor("coaching", "area", "Pune")) as string,
      /Kothrud या Baner/
    );
    assert.match(
      runInLanguage("pa", () => questionFor("coaching", "area", "Pune")) as string,
      /Kothrud ਜਾਂ Baner/
    );
    const unknown = runInLanguage("hi", () => questionFor("coaching", "area", "Rohtak")) as string;
    assert.doesNotMatch(unknown, /जैसे/);
  });
});
