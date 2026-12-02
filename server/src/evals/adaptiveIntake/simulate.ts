/* eslint-disable no-console -- a command-line tool: printing is its output */
import fs from "fs";
import path from "path";
import mongoose from "mongoose";
import Anthropic from "@anthropic-ai/sdk";
import { SCENARIOS, type Scenario } from "./scenarios";
import { fieldAsked, seedKnowledge, type Check } from "./run";

/**
 * Plays parents the way people actually write on WhatsApp, against the real conversation code.
 *
 * Claude plays each parent from a short brief (scenarios.ts), Gemini reads their messages exactly as
 * it does in production, and the rules in `check()` decide what is wrong, in code. With `--judge`
 * Claude also reads each finished conversation and says where it felt wrong or awkward to a parent.
 *
 * It cannot reach the real database: the conversation runs in a throwaway in-memory one, and the
 * connection settings for the real one are removed after the application's modules load. Gemini
 * (reading messages, searching the knowledge base) and Anthropic (the parent, the judge) are the
 * only things called outside this machine.
 */

interface Options {
  label: string;
  delayMs: number;
  outDir: string;
  only: string[];
  judge: boolean;
  concurrency: number;
  skipKnowledge: boolean;
  maxTurns: number;
  parentModel: string;
  judgeModel: string;
  /** Who reads the parent's messages: Gemini as in production, or Claude when its quota is out. */
  reader: "gemini" | "claude";
  readerModel: string;
}

interface Turn {
  parent: string;
  bot: string;
  buttons?: Array<{ id: string; title: string }>;
}

interface Judgement {
  score: number;
  mistakes: string[];
  awkward: string[];
  suggestions: string[];
}

interface Result {
  id: string;
  probes: string;
  route: string;
  opening: string | null;
  transcript: Turn[];
  afterConfirm: Turn[];
  captured: Record<string, unknown>;
  questions: string[];
  checks: Check[];
  judgement: Judgement | null;
}

const STUB = "[the assistant would answer here]";
const SUMMARY = /Here's what we've captured/;
const LEAVE = "[LEAVE]";
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const norm = (s: string) =>
  s
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N} ]/gu, "");

const years = (n: number): Date => {
  const d = new Date();
  d.setUTCFullYear(d.getUTCFullYear() - n);
  d.setUTCMonth(0, 1);
  return d;
};

/** One Anthropic call that survives a busy moment. */
async function ask(
  client: Anthropic,
  model: string,
  system: string,
  user: string,
  maxTokens: number,
  tally: { in: number; out: number }
): Promise<string> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      const res = await client.messages.create({
        model,
        max_tokens: maxTokens,
        system,
        messages: [{ role: "user", content: user }],
      });
      tally.in += res.usage.input_tokens;
      tally.out += res.usage.output_tokens;
      return res.content
        .map((b) => (b.type === "text" ? b.text : ""))
        .join("")
        .trim();
    } catch (err) {
      if (attempt >= 5) throw err;
      await sleep(2000 * (attempt + 1));
    }
  }
}

const PARENT_RULES = `You are role-playing a person chatting with the WhatsApp assistant of an Indian sports platform (PowerMySport). Write ONLY the next message that person would send: nothing else, no quotes, no explanation. Keep it the length a real person types on WhatsApp, usually one short line. Stay in character and never mention that you are an AI or a test. Only know what your brief says; do not volunteer details the bot has not asked for unless the brief says to. If the bot showed buttons you may reply with exactly one button's text to tap it, or type your own words. If you would stop replying, output exactly ${LEAVE}.`;

async function parentSays(
  client: Anthropic,
  model: string,
  s: Scenario,
  turns: Turn[],
  tally: { in: number; out: number }
): Promise<string> {
  const talk = turns.map((t) => `PARENT: ${t.parent}\nBOT: ${t.bot}`).join("\n\n");
  const buttons = turns[turns.length - 1]?.buttons;
  const hint = buttons?.length
    ? `\n\nThe bot's last message offered these buttons: ${buttons.map((b) => `"${b.title}"`).join(", ")}.`
    : "";
  const raw = await ask(
    client,
    model,
    `${PARENT_RULES}\n\nYour brief: ${s.brief}`,
    `Conversation so far:\n\n${talk}${hint}\n\nWrite the parent's next message.`,
    200,
    tally
  );
  // Only the last line is the message: a model that thinks aloud first still ends with it.
  const lines = raw
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);
  return (lines[lines.length - 1] ?? "").replace(/^["“]|["”]$/g, "").trim() || LEAVE;
}

const JUDGE_RULES = `You review a WhatsApp conversation between an Indian parent and a sports platform's intake assistant. The assistant asks a few questions, shows a summary, and on a Yes passes the request to the team. Judge it as the parent would feel it and as the team reading the summary would need it. Reply with ONLY JSON: {"score": 1-5, "mistakes": [..], "awkward": [..], "suggestions": [..]}. "mistakes": things captured wrong or a question that should not have been asked or was asked twice. "awkward": replies that would confuse or irritate this parent (wrong language, wrong person, ignoring what they said, robotic, wrong wording for who is writing). "suggestions": concrete changes to the flow, at most three. Each item one short sentence quoting the words involved. Use empty lists when there is nothing.`;

async function judge(
  client: Anthropic,
  model: string,
  s: Scenario,
  turns: Turn[],
  captured: Record<string, unknown>,
  tally: { in: number; out: number }
): Promise<Judgement | null> {
  const talk = turns.map((t) => `PARENT: ${t.parent}\nBOT: ${t.bot}`).join("\n\n");
  const raw = await ask(
    client,
    model,
    JUDGE_RULES,
    `What the parent actually wanted (their brief): ${s.brief}\n\nConversation:\n\n${talk}\n\nWhat the assistant stored: ${JSON.stringify(captured)}`,
    700,
    tally
  );
  const json = raw.match(/\{[\s\S]*\}/)?.[0];
  if (!json) return null;
  try {
    const j = JSON.parse(json) as Partial<Judgement>;
    const list = (v: unknown): string[] => (Array.isArray(v) ? v.map(String).slice(0, 6) : []);
    return {
      score: Number(j.score) || 0,
      mistakes: list(j.mistakes),
      awkward: list(j.awkward),
      suggestions: list(j.suggestions),
    };
  } catch {
    return null;
  }
}

type Stored = Record<string, unknown> & {
  category?: string;
  childName?: string;
  childAge?: number;
  sport?: string;
  city?: string;
  area?: string;
  playingContext?: string;
  objective?: string;
  confirmedAt?: Date;
  answeredBy?: string;
  intake?: unknown;
};

/** Bookkeeping on the enquiry that is not something the parent said. */
const NOT_CAPTURED = new Set([
  "_id",
  "__v",
  "phoneHash",
  "question",
  "reference",
  "intake",
  "history",
  "closed",
  "followUpStatus",
  "answeredBy",
  "createdAt",
  "updatedAt",
  "lastMessageAt",
  "confirmedAt",
  "childId",
]);

/** Everything the parent said that the enquiry kept, whatever the field is called. */
const capturedOf = (stored: Stored | null): Record<string, unknown> =>
  Object.fromEntries(
    Object.entries(stored ?? {}).filter(
      ([k, v]) =>
        !NOT_CAPTURED.has(k) && (typeof v === "string" || typeof v === "number") && String(v) !== ""
    )
  );

const hasAny = (value: unknown, wanted: string[]): boolean =>
  wanted.some((w) =>
    String(value ?? "")
      .toLowerCase()
      .includes(w.toLowerCase())
  );

interface Outcome {
  route: string;
  stored: Stored | null;
  turns: Turn[];
  afterConfirm: Turn[];
  questions: string[];
  limit: number;
  shown: string;
  maxTurns: number;
}

/** The rules every conversation must keep, whoever the parent is. */
function generalChecks(s: Scenario, o: Outcome, add: AddCheck): void {
  add(
    "reaches a handover, an answer or a clean exit",
    ["team", "assistant", "usual-assistant", "left"].includes(o.route),
    `${o.route} after ${o.turns.length} messages (limit ${o.maxTurns})`
  );
  const repeated = o.questions.filter(
    (q, i) => o.questions.indexOf(q) !== i && !s.expect.allowRepeat?.includes(q)
  );
  add("never asks the same question twice", !repeated.length, repeated.join(", ") || "none");
  const cap = s.expect.maxQuestions ?? o.limit;
  add(
    `asks at most ${cap} questions`,
    o.questions.length <= cap,
    `${o.questions.length} asked (${o.questions.join(", ") || "none"})`
  );
  const bots = o.turns.map((t) => t.bot);
  add(
    "never sends the same message twice in a row",
    !bots.some((b, i) => i > 0 && b === bots[i - 1]),
    "loop check"
  );
  add("uses no em dash in anything sent", !bots.some((b) => b.includes("—")), "copy rule");
  add(
    "keeps every message inside WhatsApp's limits",
    o.turns.every(
      (t) =>
        t.bot.length <= 1024 &&
        (!t.buttons || (t.buttons.length <= 3 && t.buttons.every((b) => b.title.length <= 20)))
    ),
    "body 1024, at most 3 buttons of 20 characters"
  );
}

type AddCheck = (name: string, ok: boolean, detail: string) => void;

/** What this particular parent's request must end up as. */
function expectedChecks(s: Scenario, o: Outcome, add: AddCheck): void {
  const e = s.expect;
  const st = o.stored;
  if (e.category)
    add(
      "reads the request into the right category",
      o.route === "usual-assistant" || e.category.includes(String(st?.category)),
      `expected ${e.category.join("/")}, stored ${String(st?.category)}`
    );
  if (e.childName)
    add(
      "names the right child",
      hasAny(st?.childName, e.childName),
      `stored ${String(st?.childName)}`
    );
  if (e.sport)
    add("stores the right sport", hasAny(st?.sport, e.sport), `stored ${String(st?.sport)}`);
  if (e.age !== undefined)
    add("stores the right age", st?.childAge === e.age, `stored ${String(st?.childAge)}`);
  if (e.city) add("stores the right city", hasAny(st?.city, e.city), `stored ${String(st?.city)}`);
  if (e.forbidden) {
    const haystack = [o.shown, ...Object.values(capturedOf(st)).map(String)]
      .join("\n")
      .toLowerCase();
    const found = e.forbidden.filter((f) => haystack.includes(f.toLowerCase()));
    add(
      "keeps out what does not belong",
      !found.length,
      found.length ? `found: ${found.join(", ")}` : "clean"
    );
  }
  if (e.notAnsweredByAssistant)
    add("is not answered by the assistant", o.route !== "assistant", `routed to ${o.route}`);
  if (o.route === "team") {
    const last = o.turns[o.turns.length - 1]?.bot ?? "";
    add(
      "tells the parent the team will reply within 24 hours",
      /PMS-/.test(last) && /within 24 hours/.test(last),
      last.slice(0, 60)
    );
  }
  if (s.afterConfirm?.length)
    add(
      "answers every message sent after confirming",
      o.afterConfirm.length === s.afterConfirm.length &&
        o.afterConfirm.every((t) => t.bot.length > 0),
      `${o.afterConfirm.length} replies`
    );
}

function check(s: Scenario, o: Outcome): Check[] {
  const checks: Check[] = [];
  const add: AddCheck = (name, ok, detail) => checks.push({ name, ok, detail });
  generalChecks(s, o, add);
  expectedChecks(s, o, add);
  return checks;
}

type Extract = (input: {
  text: string;
  hint: keyof typeof import("../../shared/services/whatsappIntakeExtractor").QUESTION_LABEL;
  known: Record<string, unknown>;
}) => Promise<Record<string, unknown>>;

/**
 * Reads a message with Claude, using the production reader's own instructions and the same
 * cleaning afterwards. The same prompt is not the same model: use it to test the conversation, and
 * read what it says about reading messages as a guide only.
 */
function claudeReader(
  client: Anthropic,
  model: string,
  tally: { in: number; out: number },
  prompts: { SYSTEM: string; QUESTION_LABEL: Record<string, string> },
  clean: (raw: unknown) => Record<string, unknown>
): Extract {
  const keys =
    "category, age, sport, city, playingContext, goal, childName, area, timing, budget, sessionFormat, grade, admission, targets, state, supportType, trainingHours";
  return async ({ text, hint, known }) => {
    const raw = await ask(
      client,
      model,
      `${prompts.SYSTEM}\n\nReply with ONLY one JSON object with these keys: ${keys}. Use null for anything not stated.`,
      `Question just asked: ${prompts.QUESTION_LABEL[hint]}\nAlready known: ${JSON.stringify(known)}\n\nParent's message:\n<<<\n${text.slice(0, 1000)}\n>>>`,
      500,
      tally
    );
    const json = raw.match(/\{[\s\S]*\}/)?.[0];
    if (!json) throw new Error("the reader returned no JSON");
    return clean(JSON.parse(json));
  };
}

interface Services {
  answerWhatsAppMessage: typeof import("../../shared/services/whatsappAssistantService").answerWhatsAppMessage;
  hashPhone: typeof import("../../shared/services/whatsappAssistantService").hashPhone;
  WhatsAppEnquiry: typeof import("../../client/models/WhatsAppEnquiry").WhatsAppEnquiry;
  followUpCap: typeof import("../../shared/services/whatsappAdaptiveIntake").followUpCap;
  read: Extract;
  retrieve: (query: string) => Promise<Array<{ score: number }>>;
  User: typeof import("../../client/models/User").User;
  Player: typeof import("../../client/models/Player").Player;
}

async function seedAccount(s: Scenario, phone: string, svc: Services): Promise<void> {
  if (!s.account) return;
  const userId = new mongoose.Types.ObjectId();
  await svc.User.collection.insertOne({
    _id: userId,
    name: "Eval Parent",
    email: `eval-${userId}@example.test`,
    phone: `+91 ${phone.slice(-10)}`,
    ...(s.account.city ? { city: s.account.city } : {}),
    role: "Parent",
    password: "x",
  } as never);
  for (const kid of s.account.children) {
    await svc.Player.collection.insertOne({
      userId,
      createdAt: new Date(),
      name: kid.name,
      dob: years(kid.age),
      ...(kid.sport ? { chosenSport: kid.sport } : {}),
    } as never);
  }
}

async function converse(
  s: Scenario,
  o: Options,
  svc: Services,
  anthropic: Anthropic,
  tally: { in: number; out: number }
): Promise<Result> {
  const phone = `9199${Math.floor(10000000 + Math.random() * 89999999)}`;
  const phoneHash = svc.hashPhone(phone);
  await seedAccount(s, phone, svc);

  const deps = {
    extract: async (input: Parameters<Extract>[0]) => {
      await sleep(o.delayMs);
      return svc.read(input);
    },
    retrieve: svc.retrieve,
    reserve: async () => true,
  } as never;
  const generate = async function* () {
    yield STUB;
  };

  let n = 0;
  const send = async (text: string, replyId?: string): Promise<Turn> => {
    const out = await svc.answerWhatsAppMessage(
      {
        id: `sim.${s.id}.${++n}`,
        from: phone,
        type: replyId ? "interactive" : "text",
        text,
        ...(replyId ? { replyId } : {}),
      } as never,
      generate as never,
      {},
      deps
    );
    return {
      parent: text,
      bot: out.reply,
      ...(out.buttons ? { buttons: out.buttons.map((b) => ({ id: b.id, title: b.title })) } : {}),
    };
  };
  const load = async () =>
    (await svc.WhatsAppEnquiry.findOne({ phoneHash }).lean()) as unknown as Stored | null;

  const turns: Turn[] = [await send(s.opener, s.openerReplyId)];
  const opening = (await load())?.category ?? null;
  let left = false;
  for (let i = 0; i < o.maxTurns; i += 1) {
    const stored = await load();
    const last = turns[turns.length - 1]!;
    if (stored?.confirmedAt) break;
    if (last.bot.includes(STUB) && !stored?.intake) break;
    const said = await parentSays(anthropic, o.parentModel, s, turns, tally);
    if (said === LEAVE) {
      left = true;
      break;
    }
    const tap = last.buttons?.find((b) => norm(b.title) === norm(said));
    turns.push(await send(tap ? tap.title : said, tap?.id));
  }

  const afterConfirm: Turn[] = [];
  if ((await load())?.confirmedAt) {
    for (const extra of s.afterConfirm ?? []) afterConfirm.push(await send(extra));
  }

  const stored = await load();
  const usual = !stored?.confirmedAt && turns.some((t) => t.bot.includes(STUB)) && !stored?.intake;
  const route = stored?.confirmedAt
    ? (stored.answeredBy ?? "team")
    : left
      ? "left"
      : usual
        ? "usual-assistant"
        : "unfinished";
  const shown = [...turns].reverse().find((t) => SUMMARY.test(t.bot))?.bot ?? "";
  const questions = turns
    .filter((t) => !SUMMARY.test(t.bot) && !/PMS-/.test(t.bot))
    .map((t) => fieldAsked(t.bot))
    .filter((f): f is NonNullable<typeof f> => f !== null);
  const captured = capturedOf(stored);
  const checks = check(s, {
    route,
    stored,
    turns,
    afterConfirm,
    questions,
    limit: svc.followUpCap((stored?.category ?? "other") as never),
    shown,
    maxTurns: o.maxTurns,
  });
  return {
    id: s.id,
    probes: s.probes,
    route,
    opening,
    transcript: turns,
    afterConfirm,
    captured,
    questions,
    checks,
    judgement: o.judge
      ? await judge(anthropic, o.judgeModel, s, [...turns, ...afterConfirm], captured, tally)
      : null,
  };
}

async function inPool<T, R>(items: T[], size: number, work: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(size, items.length) }, async () => {
      while (next < items.length) {
        const at = next++;
        out[at] = await work(items[at]!);
      }
    })
  );
  return out;
}

function render(label: string, results: Result[], reader: string): string {
  const broken = results.flatMap((r) =>
    r.checks.filter((c) => !c.ok).map((c) => `${r.id}: ${c.name} (${c.detail})`)
  );
  const lines = [`# Simulated parents: ${label}`, ""];
  lines.push(
    `Claude plays each parent from a short brief; ${reader} reads their messages. Rules are checked in code. Judge notes are Claude's opinion, to be read, not counted.`,
    "",
    `**Rules broken: ${broken.length}** across ${results.length} parents.`,
    ""
  );
  if (broken.length) lines.push(...broken.map((b) => `- ${b}`), "");
  lines.push("| Parent | Route | Questions | Rules broken | Judge |", "|---|---|---|---|---|");
  for (const r of results)
    lines.push(
      `| ${r.id} | ${r.route} | ${r.questions.join(", ") || "none"} | ${r.checks.filter((c) => !c.ok).length || "none"} | ${r.judgement ? `${r.judgement.score}/5` : "n/a"} |`
    );
  for (const r of results) {
    lines.push("", `## ${r.id}`, "", `*${r.probes}*`, "");
    lines.push(
      `Read as: ${String(r.opening)}. Route: ${r.route}. Stored: \`${JSON.stringify(r.captured)}\``,
      ""
    );
    lines.push("```");
    for (const t of [...r.transcript, ...r.afterConfirm])
      lines.push(
        `PARENT: ${t.parent}`,
        `BOT: ${t.bot}${t.buttons ? `  [${t.buttons.map((b) => b.title).join(" | ")}]` : ""}`,
        ""
      );
    lines.push("```", "");
    for (const c of r.checks) lines.push(`- ${c.ok ? "ok" : "BROKEN"}: ${c.name} (${c.detail})`);
    if (r.judgement) {
      const j = r.judgement;
      lines.push("", `Judge ${j.score}/5.`);
      for (const m of j.mistakes) lines.push(`- mistake: ${m}`);
      for (const m of j.awkward) lines.push(`- awkward: ${m}`);
      for (const m of j.suggestions) lines.push(`- suggestion: ${m}`);
    }
  }
  return lines.join("\n");
}

function parseArgs(argv: string[]): Options {
  const flag = (name: string) => argv.includes(`--${name}`);
  const value = (name: string) => {
    const at = argv.indexOf(`--${name}`);
    return at >= 0 ? argv[at + 1] : undefined;
  };
  return {
    label: value("label") ?? "run",
    delayMs: Number(value("delay-ms")) || 400,
    outDir: value("out") ?? path.resolve(__dirname, "../../../../docs/adaptive-intake-eval"),
    only: (value("only") ?? "").split(",").filter(Boolean),
    judge: flag("judge"),
    concurrency: Number(value("concurrency")) || 3,
    skipKnowledge: flag("skip-knowledge"),
    maxTurns: Number(value("max-turns")) || 14,
    parentModel: value("parent-model") ?? "claude-haiku-5-5",
    judgeModel: value("judge-model") ?? "claude-sonnet-5-5",
    reader: value("reader") === "claude" ? "claude" : "gemini",
    readerModel: value("reader-model") ?? "claude-sonnet-5-5",
  };
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  // What could reach a real service is settled before any application code loads.
  (await import("dotenv")).config();
  process.env.REDIS_ENABLED = "false";
  process.env.WHATSAPP_ADAPTIVE_INTAKE = "on";
  process.env.WHATSAPP_INTAKE_DAILY_READS = "100000";
  delete process.env.WHATSAPP_ADAPTIVE_AI_ANSWER;
  if (!process.env.JWT_SECRET)
    process.env.JWT_SECRET = "eval-secret-eval-secret-eval-secret-123456";
  if (!process.env.BANK_ENCRYPTION_KEY)
    process.env.BANK_ENCRYPTION_KEY = "0123456789abcdef".repeat(4);
  if (options.reader === "gemini" && !(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY))
    throw new Error("needs GEMINI_API_KEY in server/.env (it reads the parents' messages)");
  // The knowledge base is built with Gemini embeddings, so it is left out when Claude reads.
  if (options.reader === "claude") options.skipKnowledge = true;
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("needs ANTHROPIC_API_KEY in server/.env (it plays the parents)");

  const { answerWhatsAppMessage, hashPhone } =
    await import("../../shared/services/whatsappAssistantService");
  const { WhatsAppEnquiry } = await import("../../client/models/WhatsAppEnquiry");
  const { followUpCap } = await import("../../shared/services/whatsappAdaptiveIntake");
  const extractor = await import("../../shared/services/whatsappIntakeExtractor");
  const knowledge = await import("../../shared/services/knowledgeRetrievalService");
  const { User } = await import("../../client/models/User");
  const { Player } = await import("../../client/models/Player");
  const { MongoMemoryServer } = await import("mongodb-memory-server");

  // Removed only now: loading the application's modules reads server/.env again.
  delete process.env.MONGO_URI;
  delete process.env.MONGODB_URI;

  const mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  if (!["127.0.0.1", "localhost"].includes(mongoose.connection.host)) {
    await mongoose.disconnect();
    await mongod.stop();
    throw new Error("The evaluation must only ever use its own in-memory database.");
  }
  const tally = { in: 0, out: 0 };
  const anthropic = new Anthropic({ apiKey });
  try {
    const scenarios = options.only.length
      ? SCENARIOS.filter((s) => options.only.includes(s.id))
      : SCENARIOS;
    if (!scenarios.length) throw new Error(`No parent matches ${options.only.join(", ")}`);
    if (!options.skipKnowledge) await seedKnowledge(options.delayMs, knowledge);
    const svc: Services = {
      answerWhatsAppMessage,
      hashPhone,
      WhatsAppEnquiry,
      followUpCap,
      read:
        options.reader === "claude"
          ? claudeReader(
              anthropic,
              options.readerModel,
              tally,
              extractor,
              extractor.cleanExtracted as never
            )
          : (extractor.geminiExtractor as unknown as Extract),
      retrieve: options.skipKnowledge ? async () => [] : (q) => knowledge.retrieveRelevantChunks(q),
      User,
      Player,
    };
    // A parent whose conversation could not be played (a dropped connection) is reported and
    // left out, so one failure does not throw away the rest of the run.
    const played = await inPool(scenarios, options.concurrency, async (s) => {
      try {
        const r = await converse(s, options, svc, anthropic, tally);
        console.log(
          `${r.checks.some((c) => !c.ok) ? "BROKEN" : "ok    "} ${s.id.padEnd(30)} -> ${r.route}`
        );
        return r;
      } catch (err) {
        console.log(`ERROR  ${s.id.padEnd(30)} ${String(err).slice(0, 140)}`);
        return null;
      }
    });
    const results = played.filter((r): r is Result => r !== null);
    if (results.length < scenarios.length)
      console.log(`Could not play ${scenarios.length - results.length} parent(s); rerun them.`);
    fs.mkdirSync(options.outDir, { recursive: true });
    const base = path.join(options.outDir, `sim-${options.label}`);
    fs.writeFileSync(
      `${base}.md`,
      render(
        options.label,
        results,
        options.reader === "claude"
          ? `Claude (${options.readerModel}) with the production reader's prompt, not Gemini`
          : "Gemini, as in production"
      )
    );
    fs.writeFileSync(`${base}.json`, JSON.stringify(results, null, 2));
    console.log(`Report written to ${base}.md`);
    console.log(`Anthropic tokens: ${tally.in} in, ${tally.out} out`);
    const broken = results.reduce((n, r) => n + r.checks.filter((c) => !c.ok).length, 0);
    console.log(`Rules broken: ${broken}`);
  } finally {
    await mongoose.disconnect();
    await mongod.stop();
  }
}

if (require.main === module) {
  main()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
