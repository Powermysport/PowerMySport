import assert = require("node:assert/strict");
const { describe, it } = require("node:test");

const {
  FOLLOW_UP_WHAT_WORDS,
  LINK_LABEL_DEFAULT,
  LINK_LABEL_WORDS,
  NEXT_STEP_ROW_WORDS,
  TEXT,
  WELCOME_ROW_WORDS,
} = require("../shared/services/whatsappCopy");
const {
  WELCOME_BODY,
  WELCOME_ROWS,
  FEEDBACK_BUTTONS,
  followUpReply,
  welcomeRows,
  splitLinkButton,
} = require("../shared/services/whatsappInteractive");
const { runInLanguage, LANGUAGES } = require("../shared/services/whatsappLanguage");

type Words = { en: string; hi: string; pa: string };

const DEVANAGARI = /[ऀ-ॿ]/;
const GURMUKHI = /[਀-੿]/;
const allWords = (): Array<[string, Words]> => [
  ...Object.entries(TEXT as Record<string, Words>),
  ...(WELCOME_ROW_WORDS as Array<{ id: string; title: Words }>).map((r): [string, Words] => [
    r.id,
    r.title,
  ]),
  ...(NEXT_STEP_ROW_WORDS as Array<{ id: string; title: Words }>).map((r): [string, Words] => [
    r.id,
    r.title,
  ]),
  ...Object.entries(FOLLOW_UP_WHAT_WORDS as Record<string, Words>),
  ...(LINK_LABEL_WORDS as Array<[RegExp, Words]>).map(([re, w]): [string, Words] => [
    String(re),
    w,
  ]),
  ["link-default", LINK_LABEL_DEFAULT as Words],
];

describe("the WhatsApp copy in English, Hindi and Punjabi", () => {
  it("has every line in all three languages, in the right script", () => {
    for (const [key, words] of allWords()) {
      assert.ok(words.en.trim(), `${key} has English`);
      assert.match(words.hi, DEVANAGARI, `${key} has Hindi in Devanagari`);
      assert.match(words.pa, GURMUKHI, `${key} has Punjabi in Gurmukhi`);
      assert.doesNotMatch(words.hi, GURMUKHI, `${key}: Hindi has no Gurmukhi`);
      // The danda (।) ends sentences in both scripts and lives in the Devanagari block.
      assert.doesNotMatch(
        words.pa.replace(/[।॥]/g, ""),
        DEVANAGARI,
        `${key}: Punjabi has no Devanagari`
      );
    }
  });

  it("keeps list rows within 24 characters and buttons and labels within 20", () => {
    for (const language of LANGUAGES as string[]) {
      for (const row of [...WELCOME_ROW_WORDS, ...NEXT_STEP_ROW_WORDS] as Array<{
        id: string;
        title: Words;
      }>) {
        const title = row.title[language as keyof Words];
        assert.ok(title.length <= 24, `${row.id} (${language}) is ${title.length}: ${title}`);
      }
      const short: Array<[string, Words]> = [
        ["welcomeButton", TEXT.welcomeButton],
        ["nextStepsButton", TEXT.nextStepsButton],
        ["feedbackYes", TEXT.feedbackYes],
        ["feedbackNo", TEXT.feedbackNo],
        ["askTeamButton", TEXT.askTeamButton],
        ["slotsButton", TEXT.slotsButton],
        ["link default", LINK_LABEL_DEFAULT],
        ...(LINK_LABEL_WORDS as Array<[RegExp, Words]>).map(([re, w]): [string, Words] => [
          String(re),
          w,
        ]),
      ];
      for (const [key, words] of short) {
        const text = words[language as keyof Words];
        assert.ok(text.length <= 20, `${key} (${language}) is ${text.length}: ${text}`);
      }
    }
  });

  it("keeps every body within WhatsApp's limits", () => {
    for (const [key, words] of allWords()) {
      for (const language of ["en", "hi", "pa"] as const) {
        assert.ok(words[language].length <= 1024, `${key} (${language}) is over 1024 characters`);
      }
    }
  });

  it("is the source of the English text used everywhere else", () => {
    assert.equal(WELCOME_BODY, TEXT.welcomeBody.en);
    assert.deepEqual(
      WELCOME_ROWS.map((r: { id: string }) => r.id),
      (WELCOME_ROW_WORDS as Array<{ id: string }>).map((r) => r.id)
    );
    assert.deepEqual(
      FEEDBACK_BUTTONS.map((b: { title: string }) => b.title),
      [TEXT.feedbackYes.en, TEXT.feedbackNo.en]
    );
  });

  it("gives the same menu rows, with the same ids, in every language", () => {
    const ids = (WELCOME_ROW_WORDS as Array<{ id: string }>).map((r) => r.id);
    for (const language of LANGUAGES as string[]) {
      const rows = runInLanguage(language, welcomeRows) as Array<{ id: string; title: string }>;
      assert.deepEqual(
        rows.map((r) => r.id),
        ids
      );
      if (language !== "en") assert.notEqual(rows[0]!.title, WELCOME_ROWS[0].title);
    }
  });

  it("tells the parent the team will reply, with the reference, in each language", () => {
    for (const [language, script] of [
      ["hi", DEVANAGARI],
      ["pa", GURMUKHI],
    ] as const) {
      const reply = runInLanguage(language, () => followUpReply("coach", "PMS-ABC12")) as string;
      assert.match(reply, script);
      assert.ok(reply.includes("PMS-ABC12"), "the reference is in it");
    }
    assert.match(followUpReply("coach", "PMS-ABC12"), /Thank you! We have noted/);
  });

  it("labels a link button in the parent's language", () => {
    const text = "See the open times here: https://powermysport.com/experts";
    const link = runInLanguage("hi", () => splitLinkButton(text)) as { label: string };
    assert.match(link.label, DEVANAGARI);
    assert.equal(splitLinkButton(text).label, "Browse experts");
  });

  it("keeps STOP and the brand in Latin letters in the notices", () => {
    for (const key of ["firstContactNotice", "firstContactNoticeMember"] as const) {
      for (const language of ["hi", "pa"] as const) {
        assert.ok(TEXT[key][language].includes("STOP"), `${key} (${language}) says STOP`);
        assert.ok(TEXT[key][language].includes("PowerMySport"), `${key} (${language}) names it`);
      }
    }
  });
});
