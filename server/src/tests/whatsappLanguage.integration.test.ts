// Choosing the language the WhatsApp assistant talks in: asked once on first contact, the parent's
// first message kept and answered after the choice, remembered per number, and changeable later.
process.env.JWT_SECRET = "test-secret-test-secret-test-secret-1234567890";
process.env.REDIS_ENABLED = "false";

import assert = require("node:assert/strict");
const { after, afterEach, before, beforeEach, describe, it } = require("node:test");
const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");

const { WhatsAppConversation } = require("../client/models/WhatsAppConversation");
const { WhatsAppEnquiry } = require("../client/models/WhatsAppEnquiry");
const { answerWhatsAppMessage, hashPhone } = require("../shared/services/whatsappAssistantService");
const {
  currentLanguage,
  languageFromText,
  wantsLanguageChange,
  LANGUAGE_BUTTONS,
} = require("../shared/services/whatsappLanguage");
const redis = require("../config/redis").default;

let mongod: { getUri(): string; stop(): Promise<void> };

before(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
});

after(async () => {
  await mongoose.disconnect();
  await mongod.stop();
  redis.disconnect();
});

beforeEach(async () => {
  process.env.WHATSAPP_LANGUAGE_CHOICE = "on";
  await Promise.all([WhatsAppConversation.deleteMany({}), WhatsAppEnquiry.deleteMany({})]);
});

afterEach(() => {
  delete process.env.WHATSAPP_LANGUAGE_CHOICE;
  delete process.env.WHATSAPP_ADAPTIVE_INTAKE;
});

const PHONE = "919876543210";
let n = 0;
const msg = (text: string | null, replyId?: string) => ({
  id: `wamid.lang.${++n}`,
  from: PHONE,
  type: replyId ? "interactive" : "text",
  text,
  ...(replyId ? { replyId } : {}),
});

type Seen = { userMessage: string; language: string; system?: string };
const stub = (reply: string, seen?: Seen[]) =>
  async function* (system: string, _history: unknown[], userMessage: string) {
    seen?.push({ userMessage, language: currentLanguage(), system });
    yield reply;
  };

const say = (text: string | null, replyId?: string, seen?: Seen[]) =>
  answerWhatsAppMessage(msg(text, replyId), stub("Here you go.", seen));

describe("asking for the language on first contact", () => {
  it("asks in all three languages, with three buttons, before answering anything", async () => {
    const seen: Seen[] = [];
    const out = await say("Hi", undefined, seen);
    assert.deepEqual(
      out.buttons.map((b: { id: string }) => b.id),
      ["lang_en", "lang_hi", "lang_pa"]
    );
    assert.ok(out.buttons.every((b: { title: string }) => b.title.length <= 20));
    assert.match(out.reply, /Which language/);
    assert.match(out.reply, /[ऀ-ॿ]/, "Hindi is in the question");
    assert.match(out.reply, /[਀-੿]/, "Punjabi is in the question");
    assert.equal(out.firstContact, false, "the privacy notice waits for the chosen language");
    assert.equal(seen.length, 0, "the assistant was not asked yet");
  });

  it("answers the first message after the choice, in the chosen language, and shows the notice then", async () => {
    const seen: Seen[] = [];
    await say("Which sport suits my 9 year old?", undefined, seen);
    const out = await say(null, "lang_hi", seen);
    assert.equal(out.language, "hi");
    assert.equal(out.firstContact, true, "the notice is sent now, once");
    assert.deepEqual(
      seen.map(({ userMessage, language }) => ({ userMessage, language })),
      [{ userMessage: "Which sport suits my 9 year old?", language: "hi" }]
    );
    assert.equal((await WhatsAppConversation.findOne({}).lean()).language, "hi");
  });

  it("shows the welcome menu after the choice when the first message was only a greeting", async () => {
    await say("Hi");
    const out = await say(null, "lang_pa");
    assert.equal(out.language, "pa");
    assert.equal(out.menu, true);
  });

  it("takes the language typed instead of tapped, in any script", async () => {
    for (const [typed, language] of [
      ["हिंदी", "hi"],
      ["Hindi", "hi"],
      ["ਪੰਜਾਬੀ", "pa"],
      ["punjabi please", "pa"],
      ["English", "en"],
    ] as const) {
      await WhatsAppConversation.deleteMany({});
      await say("Hello");
      const out = await say(typed);
      assert.equal(out.language, language, `"${typed}"`);
    }
  });

  it("asks again, keeping the newest message, when the parent types something else", async () => {
    const seen: Seen[] = [];
    await say("Hello");
    const again = await say("My son plays tennis", undefined, seen);
    assert.match(again.reply, /Which language/);
    await say(null, "lang_en", seen);
    assert.deepEqual(
      seen.map((s) => s.userMessage),
      ["My son plays tennis"]
    );
  });

  it("does not ask a parent who already has a conversation, and answers in English", async () => {
    await WhatsAppConversation.create({
      phoneHash: hashPhone(PHONE),
      messages: [
        { role: "user", content: "Hi" },
        { role: "assistant", content: "Hello" },
      ],
      totalMessageCount: 1,
    });
    const seen: Seen[] = [];
    const out = await say("Which sport suits my son?", undefined, seen);
    assert.equal(out.buttons, undefined);
    assert.deepEqual(
      seen.map(({ userMessage, language }) => ({ userMessage, language })),
      [{ userMessage: "Which sport suits my son?", language: "en" }]
    );
  });

  it("is off unless switched on", async () => {
    delete process.env.WHATSAPP_LANGUAGE_CHOICE;
    const seen: Seen[] = [];
    const out = await say("Which sport suits my son?", undefined, seen);
    assert.equal(out.buttons, undefined);
    assert.equal(seen.length, 1);
  });

  it("lets STOP through without asking for a language first", async () => {
    const out = await say("STOP");
    assert.equal(out.buttons, undefined);
    assert.match(out.reply, /deleted/);
  });
});

describe("remembering and changing the language", () => {
  it("answers every later message in the chosen language", async () => {
    const seen: Seen[] = [];
    await say("Hello");
    await say(null, "lang_hi", seen);
    await say("Which tournaments are there?", undefined, seen);
    assert.equal(seen[seen.length - 1]!.language, "hi");
  });

  it("asks again when the parent types 'language', and switches", async () => {
    const seen: Seen[] = [];
    await say("Hello");
    await say(null, "lang_hi", seen);
    const prompt = await say("language", undefined, seen);
    assert.deepEqual(
      prompt.buttons.map((b: { id: string }) => b.id),
      ["lang_en", "lang_hi", "lang_pa"]
    );
    const done = await say(null, "lang_pa", seen);
    assert.equal(done.language, "pa");
    await say("Which tournaments are there?", undefined, seen);
    assert.equal(seen[seen.length - 1]!.language, "pa");
  });

  it("does not take a question about a language as a request to change it", async () => {
    await say("Hello");
    await say(null, "lang_en");
    const seen: Seen[] = [];
    const out = await say("Which language does the coach speak?", undefined, seen);
    assert.equal(out.buttons, undefined);
    assert.equal(seen.length, 1);
  });
});

describe("telling the assistant which language to answer in", () => {
  it("asks for Hindi in Devanagari, or Punjabi in Gurmukhi, and says nothing extra for English", async () => {
    for (const [tap, expected] of [
      ["lang_hi", /Hindi.*Devanagari/s],
      ["lang_pa", /Punjabi.*Gurmukhi/s],
    ] as const) {
      await WhatsAppConversation.deleteMany({});
      const seen: Seen[] = [];
      await say("Which sport suits my son?", undefined, seen);
      await say(null, tap, seen);
      assert.match(seen[0]!.system!, expected, tap);
    }
    await WhatsAppConversation.deleteMany({});
    const seen: Seen[] = [];
    await say("Which sport suits my son?", undefined, seen);
    await say(null, "lang_en", seen);
    assert.doesNotMatch(seen[0]!.system!, /## Language/);
  });
});

describe("the intake questions in the chosen language", () => {
  const OPENER = "My son is 13 and plays tennis. How can he start AITA tournaments?";
  const reading = [
    { category: "tournaments", age: 13, sport: "tennis", goal: "Start AITA tournaments" },
    { city: "Chandigarh" },
    { playingContext: "A few local tournaments" },
  ];
  const run = async (tap: string) => {
    process.env.WHATSAPP_ADAPTIVE_INTAKE = "on";
    const queue = [...reading];
    const extract = async () => queue.shift() ?? {};
    const talk = (text: string | null, replyId?: string) =>
      answerWhatsAppMessage(msg(text, replyId), stub("-"), {}, { extract });
    await talk(OPENER);
    const first = await talk(null, tap);
    const second = await talk("Chandigarh");
    const summary = await talk("He played a few local tournaments");
    const done = await talk("Yes", "intake_yes");
    return { first, second, summary, done };
  };

  it("asks, summarises and acknowledges in Hindi, with Hindi buttons", async () => {
    const { first, second, summary, done } = await run("lang_hi");
    assert.match(first.reply, /[ऀ-ॿ]/);
    assert.doesNotMatch(first.reply, /Which city/);
    assert.match(second.reply, /[ऀ-ॿ]/);
    assert.match(summary.reply, /^हमने यह दर्ज किया है:/);
    assert.match(summary.reply, /बच्चा: 13 साल/);
    assert.match(summary.reply, /खेल: Tennis/);
    assert.deepEqual(
      summary.buttons.map((b: { id: string }) => b.id),
      ["intake_yes", "intake_change"]
    );
    assert.ok(summary.buttons.every((b: { title: string }) => b.title.length <= 20));
    assert.match(summary.buttons[0].title, /[ऀ-ॿ]/);
    assert.match(done.reply, /PMS-/);
    assert.match(done.reply, /24 घंटे/);
  });

  it("asks, summarises and acknowledges in Punjabi, with Punjabi buttons", async () => {
    const { first, summary, done } = await run("lang_pa");
    assert.match(first.reply, /[਀-੿]/);
    assert.match(summary.reply, /^ਅਸੀਂ ਇਹ ਦਰਜ ਕੀਤਾ ਹੈ:/);
    assert.match(summary.reply, /ਬੱਚਾ: 13 ਸਾਲ/);
    assert.match(summary.buttons[0].title, /[਀-੿]/);
    assert.match(done.reply, /24 ਘੰਟਿਆਂ/);
  });

  it("keeps what the team reads in English whatever the parent chose", async () => {
    await run("lang_hi");
    const e = await WhatsAppEnquiry.findOne({}).lean();
    assert.match(e.followUpSummary, /13 years old/);
    assert.match(e.followUpSummary, /Tournaments/);
    assert.doesNotMatch(e.followUpSummary, /[ऀ-ॿ਀-੿]/);
  });

  it("is English for a parent who chose English", async () => {
    const { first, summary } = await run("lang_en");
    assert.match(first.reply, /Which city/);
    assert.match(summary.reply, /^Here's what we've captured:/);
  });
});

describe("the parts that need no database", () => {
  it("recognises a request to change language, in three scripts, and nothing longer", () => {
    for (const yes of [
      "language",
      "Change language",
      "भाषा",
      "भाषा बदलें",
      "ਭਾਸ਼ਾ",
      "bhasha badlo",
    ]) {
      assert.equal(wantsLanguageChange(yes), true, yes);
    }
    for (const no of [
      "Which language does the coach speak?",
      "my son plays tennis",
      "",
      "tournament language rules for entry",
    ]) {
      assert.equal(wantsLanguageChange(no), false, no);
    }
  });

  it("reads a language from a short typed answer only", () => {
    assert.equal(languageFromText("हिन्दी"), "hi");
    assert.equal(languageFromText("ਪੰਜਾਬੀ ਵਿੱਚ"), "pa");
    assert.equal(languageFromText("english"), "en");
    assert.equal(languageFromText("My son speaks Hindi at home and plays tennis"), undefined);
  });

  it("offers three buttons that fit WhatsApp", () => {
    assert.equal(LANGUAGE_BUTTONS.length, 3);
    for (const b of LANGUAGE_BUTTONS as Array<{ title: string }>) assert.ok(b.title.length <= 20);
  });
});
