import {
  ENQUIRY_IDLE_MS,
  TEAM_REPLY_PROMISE_MS,
  TEAM_THREAD_MS,
  WhatsAppEnquiry,
  type AdaptiveAsking,
  type EnquiryCategory,
  type SessionFormat,
  type WhatsAppEnquiryDocument,
} from "../../client/models/WhatsAppEnquiry";
import { newEnquiry, plain, requestFollowUp } from "./whatsappEnquiries";
import { PERSONAL_CASE, chooseRoute, type GateDeps } from "./whatsappAnswerGate";
import { queueLateInfoAlert } from "./whatsappTeamAlert";
import type { ReplyButton } from "./whatsappInteractive";
import {
  CHILD_ID,
  accountChildren,
  childButtons,
  namedIn,
  parseAge,
  parseCity,
  type AccountChild,
  type IntakeReply,
} from "./whatsappAcademyIntake";
import { Player } from "../../client/models/Player";
import { INTAKE_COPY, intakeCopy, type IntakeCopy } from "./whatsappIntakeCopy";
import {
  cleanExtracted,
  geminiExtractor,
  type ExtractHint,
  type ExtractInput,
  type Extracted,
  type IntakeExtractor,
} from "./whatsappIntakeExtractor";
import { reserveIntakeRead } from "./whatsappIntakeBudget";
import { log as __rootLog } from "../../utils/logger";
const log = __rootLog.child("whatsappAdaptiveIntake");

/**
 * The one conversation for every parent query: read what the parent said, ask only what is
 * missing, say it back, and once they confirm, the team has it and has promised a reply within
 * 24 hours. The parent should feel heard, not interrogated: a detail already in the opening
 * message is never asked again, the questions stop at a small cap, and free text is always
 * accepted next to the buttons.
 *
 * Switched on with WHATSAPP_ADAPTIVE_INTAKE=on. Off, the chat behaves as it did before this
 * existed, so the new path can ship dark and be turned off again without a deploy.
 *
 * Which question comes next, and the words of every question, are decided here in code. The model
 * only reads what the parent wrote into fields (see whatsappIntakeExtractor.ts).
 */
export const adaptiveIntakeEnabled = (): boolean => process.env.WHATSAPP_ADAPTIVE_INTAKE === "on";

/** The intake's words in the language of the answer being written (English when none was chosen). */
const copy = (): IntakeCopy => intakeCopy();

/** Longest the parent waits for the model to read a message before the plain question is used. */
export const EXTRACT_TIMEOUT_MS = 8000;

/** What the intake depends on, as parameters so tests run it without the model or Redis. */
export interface AdaptiveDeps extends GateDeps {
  extract?: IntakeExtractor;
  /** Takes one reading from the parent's daily budget; false when it is spent. */
  reserve?: (phoneHash: string) => Promise<boolean>;
  timeoutMs?: number;
}

/**
 * Every reading goes through here: inside the parent's daily budget, with a time limit, and
 * cleaned afterwards whoever produced it, so the code never trusts what came back. Throws when no
 * usable reading could be had, and the caller then asks the plain question without the model.
 */
async function callExtractor(
  deps: AdaptiveDeps,
  phoneHash: string,
  input: Omit<ExtractInput, "signal">
): Promise<Extracted> {
  if (!(await (deps.reserve ?? reserveIntakeRead)(phoneHash))) {
    throw new Error("today's reading budget is spent");
  }
  const controller = new AbortController();
  let timer: NodeJS.Timeout | undefined;
  const timedOut = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new Error("the reader took too long"));
    }, deps.timeoutMs ?? EXTRACT_TIMEOUT_MS);
  });
  try {
    const extract = deps.extract ?? geminiExtractor;
    return cleanExtracted(
      await Promise.race([extract({ ...input, signal: controller.signal }), timedOut])
    );
  } finally {
    clearTimeout(timer);
  }
}

export const ADAPTIVE_YES_ID = "intake_yes";
export const ADAPTIVE_CHANGE_ID = "intake_change";
const confirmButtons = (): ReplyButton[] => [
  { id: ADAPTIVE_YES_ID, title: copy().yes },
  { id: ADAPTIVE_CHANGE_ID, title: copy().change },
];

/** Follow-up questions asked at most, however much is still missing. */
export const MAX_FOLLOW_UPS = 3;
/**
 * Some requests have more to settle before the team can act (where and when for a coach, the
 * class and the institutions for admissions), so they may ask more. Every other kind keeps the
 * lower limit, so a parent is never quizzed for the sake of it.
 */
const FOLLOW_UP_CAP: Partial<Record<EnquiryCategory, number>> = {
  coaching: 6,
  admissions: 6,
  scholarships: 5,
  fitness: 5,
  sport: 5,
};
export const followUpCap = (category: EnquiryCategory): number =>
  FOLLOW_UP_CAP[category] ?? MAX_FOLLOW_UPS;
/** How long a half-finished conversation is remembered. Same as the coach questions. */
export const ADAPTIVE_TTL_MS = 2 * 60 * 60 * 1000;

type Field = Exclude<AdaptiveAsking, "child" | "confirm" | "fix">;

/** Localities a parent would recognise, by city, so the example is never from another city. */
const AREA_EXAMPLES: Record<string, string> = {
  pune: "Kothrud or Baner",
  mumbai: "Andheri or Powai",
  delhi: "Dwarka or Saket",
  "new delhi": "Dwarka or Saket",
  gurgaon: "Sector 56 or Golf Course Road",
  gurugram: "Sector 56 or Golf Course Road",
  noida: "Sector 18 or Sector 62",
  chandigarh: "Sector 22 or Sector 35",
  mohali: "Phase 7 or Sector 70",
  panchkula: "Sector 5 or Sector 11",
  bengaluru: "Indiranagar or Whitefield",
  bangalore: "Indiranagar or Whitefield",
  hyderabad: "Gachibowli or Kondapur",
  chennai: "Adyar or Anna Nagar",
  kolkata: "Salt Lake or New Town",
  ahmedabad: "Satellite or Bopal",
  jaipur: "Malviya Nagar or Vaishali Nagar",
  lucknow: "Gomti Nagar or Aliganj",
};

/** The question for a detail. The area question gives examples only from the parent's own city. */
export const questionFor = (category: EnquiryCategory, field: Field, city?: string): string => {
  const words = copy();
  if (field === "area") {
    const example = city ? AREA_EXAMPLES[city.trim().toLowerCase()] : undefined;
    // The table is written in English; the "or" between the two places follows the sentence.
    return words.area(example?.replace(" or ", ` ${words.or} `));
  }
  return words.questionFor[category]?.[field] ?? words.question[field];
};

/**
 * What to ask for each kind of request, most useful first. Only what that request needs: choosing
 * a sport does not ask for a class, and "something else" asks only what is wanted.
 */
const CHECKLIST: Record<EnquiryCategory, Field[]> = {
  tournaments: ["sport", "age", "city", "experience", "goal"],
  start: ["sport", "age", "city", "experience", "goal"],
  coaching: ["sport", "age", "city", "area", "timing", "format", "budget", "experience", "goal"],
  sport: ["age", "experience", "goal", "hours", "budget", "city"],
  pathway: ["sport", "age", "experience", "goal"],
  scholarships: ["sport", "age", "experience", "state", "support", "goal"],
  admissions: ["sport", "age", "grade", "admission", "city", "experience", "targets", "goal"],
  fitness: ["age", "sport", "goal", "hours", "city"],
  other: ["goal"],
};

/** How the team's list names each kind of request. */
const CATEGORY_LABEL: Record<EnquiryCategory, string> = {
  sport: "Choosing a sport",
  start: "Starting or improving",
  coaching: "Coach or academy",
  tournaments: "Tournaments",
  pathway: "Pathway",
  scholarships: "Scholarships",
  admissions: "School and college admissions",
  fitness: "Fitness and sports support",
  other: "Other",
};

/** The menu rows and buttons that start the questions on a topic, and what each is about. */
export const ADAPTIVE_CATEGORY_FOR_REPLY: Record<string, EnquiryCategory> = {
  menu_sport: "sport",
  menu_start: "start",
  menu_tournaments: "tournaments",
  menu_pathway: "pathway",
  menu_scholarships: "scholarships",
  menu_admissions: "admissions",
  menu_fitness: "fitness",
  menu_other: "other",
  next_coach: "coaching",
  next_tournaments: "tournaments",
};

export const acknowledgement = (reference: string, category?: EnquiryCategory): string => {
  const words = copy();
  return words.acknowledgement(
    reference,
    (category && words.ackExtra[category]) || words.ackExtraDefault
  );
};

// ─── The details a request can hold ───────────────────────────────────────────
// One table, read by the question picker, the saving, the summary and the typed-answer fallbacks,
// so a new detail is one entry here and not a change in five places.

/** A button that stands for an answer. */
interface Tap {
  id: string;
  title: string;
  value: string;
}

/** A detail kept as short text on the enquiry, and read back by the reader under the same name. */
type TextProp =
  "area" | "timing" | "budget" | "grade" | "targets" | "state" | "supportType" | "trainingHours";
interface TextDetail {
  prop: TextProp;
  max: number;
  /** The summary line's label. */
  label: string;
  /** A parent may pass it over: a Skip button, or "skip" and "no" typed. */
  skippable?: boolean;
  /** Buttons that stand for an answer, next to typing one. */
  taps?: Tap[];
}

const SKIP_WORDS = /^(skip|no|none|nothing|na|n\/a|nahi|nahin|not sure|flexible|no budget)[.!]*$/i;
const skipId = (field: Field): string => `intake_${field}_skip`;
/** Kept under its old name: the budget's Skip button. */
export const BUDGET_SKIP_ID = skipId("budget");

const TEXT_DETAILS: Partial<Record<Field, TextDetail>> = {
  // Shown within the Location line, so its label is not used.
  area: { prop: "area", max: 80, label: "Area" },
  timing: { prop: "timing", max: 120, label: "Timing" },
  budget: { prop: "budget", max: 60, label: "Budget", skippable: true },
  grade: { prop: "grade", max: 60, label: "Class and board" },
  targets: { prop: "targets", max: 120, label: "Institutions in mind", skippable: true },
  state: { prop: "state", max: 40, label: "State" },
  support: {
    prop: "supportType",
    max: 80,
    label: "Support wanted",
    taps: [
      { id: "intake_support_fees", title: "Fees", value: "fees" },
      { id: "intake_support_kit", title: "Kit", value: "kit" },
      { id: "intake_support_travel", title: "Travel", value: "travel" },
    ],
  },
  hours: { prop: "trainingHours", max: 40, label: "Training hours" },
};

/** A detail with a fixed set of answers, each a tap. */
interface ChoiceDetail {
  prop: "sessionFormat" | "admission";
  label: string;
  taps: Tap[];
  /** How each stored value reads in the summary. */
  display: Record<string, string>;
  /** The answer in a typed reply, when the reader could not be asked. */
  parse: (said: string) => string | undefined;
}

/** Group or one-to-one from a typed answer. */
function formatFrom(said: string): SessionFormat | undefined {
  if (/\b(either|any|both|no preference|doesn.?t matter)\b/i.test(said)) return "either";
  if (/\bone[- ]?(to|on)[- ]?one\b|\bindividual\b|\bprivate\b|\bpersonal\b|\bsolo\b/i.test(said))
    return "individual";
  if (/\b(group|batch)\b/i.test(said)) return "group";
  return undefined;
}

/** School, college or both from a typed answer. */
function admissionFrom(said: string): "school" | "college" | "both" | undefined {
  const school = /\bschool\b/i.test(said);
  const college = /\b(college|university|degree|graduation)\b/i.test(said);
  if (/\bboth\b/i.test(said) || (school && college)) return "both";
  if (college) return "college";
  if (school) return "school";
  return undefined;
}

const CHOICE_DETAILS: Partial<Record<Field, ChoiceDetail>> = {
  format: {
    prop: "sessionFormat",
    label: "Format",
    taps: [
      { id: "intake_format_group", title: "Group", value: "group" },
      { id: "intake_format_individual", title: "One-to-one", value: "individual" },
      { id: "intake_format_either", title: "Either", value: "either" },
    ],
    display: { group: "Group", individual: "One-to-one", either: "Either" },
    parse: formatFrom,
  },
  admission: {
    prop: "admission",
    label: "Admission",
    taps: [
      { id: "intake_admission_school", title: "School", value: "school" },
      { id: "intake_admission_college", title: "College", value: "college" },
      { id: "intake_admission_both", title: "Both", value: "both" },
    ],
    display: { school: "School", college: "College", both: "School and college" },
    parse: admissionFrom,
  },
};

const asButtons = (taps: Tap[]): ReplyButton[] =>
  taps.map(({ id, title }) => ({ id, title: copy().taps[id] ?? title }));
export const FORMAT_BUTTONS: ReplyButton[] = asButtons(CHOICE_DETAILS.format!.taps);

/** What a question offers to tap, if anything. */
function buttonsFor(field: Field): ReplyButton[] | undefined {
  const choice = CHOICE_DETAILS[field];
  if (choice) return asButtons(choice.taps);
  const text = TEXT_DETAILS[field];
  if (text?.taps) return asButtons(text.taps);
  if (text?.skippable) return [{ id: skipId(field), title: copy().skip }];
  return undefined;
}

/** The enquiry's own fields, read and written by name for the table above. */
const store = (e: WhatsAppEnquiryDocument): Record<string, string | undefined> =>
  e as unknown as Record<string, string | undefined>;

/**
 * An answer that needs no reading: a tap, or a typed pass on something skippable. Returns the
 * value to store, "skip" to carry on without one, or null when the answer has to be read.
 */
function shortcutFor(
  field: Field,
  replyId: string | null | undefined,
  answer: string
): { prop: string; value: string } | "skip" | null {
  const choice = CHOICE_DETAILS[field];
  const text = TEXT_DETAILS[field];
  const tap = (choice?.taps ?? text?.taps)?.find((t) => t.id === replyId);
  if (tap) return { prop: (choice?.prop ?? text?.prop)!, value: tap.value };
  if (text?.skippable && (replyId === skipId(field) || SKIP_WORDS.test(answer))) return "skip";
  return null;
}

const present = (e: WhatsAppEnquiryDocument, field: Field): boolean => {
  if (field === "sport") return Boolean(e.sport);
  if (field === "age") return e.childAge !== undefined;
  if (field === "city") return Boolean(e.city);
  if (field === "experience") return Boolean(e.playingContext);
  if (field === "goal") return Boolean(e.objective);
  const detail = CHOICE_DETAILS[field] ?? TEXT_DETAILS[field];
  return detail ? Boolean(store(e)[detail.prop]) : false;
};

/** The next question worth asking: the first missing detail not asked before, within the cap. */
function nextQuestion(
  e: WhatsAppEnquiryDocument,
  category: EnquiryCategory,
  asked: AdaptiveAsking[]
): Field | null {
  if (asked.length >= followUpCap(category)) return null;
  for (const field of CHECKLIST[category] ?? []) {
    if (!present(e, field) && !asked.includes(field)) return field;
  }
  return null;
}

const capital = (value: string): string => value.charAt(0).toUpperCase() + value.slice(1);

/**
 * Writes what the parent said on the enquiry. `overwrite` names the details this message is the
 * answer to, or "all" for the opening message and a correction; any other detail is only filled
 * when it is still empty, so a passing remark never replaces what the parent confirmed.
 */
function apply(e: WhatsAppEnquiryDocument, x: Extracted, overwrite: Field[] | "all"): void {
  const can = (field: Field): boolean =>
    overwrite === "all" || overwrite.includes(field) || !present(e, field);
  if (x.age !== undefined && can("age")) e.childAge = x.age;
  if (x.sport && can("sport")) e.sport = capital(x.sport);
  if (x.city && can("city")) e.city = x.city;
  if (x.playingContext && can("experience")) e.playingContext = x.playingContext;
  if (x.goal && can("goal")) e.objective = x.goal;
  if (x.childName && (overwrite === "all" || !e.childName)) {
    // A different child than the one on the account: answers must no longer be tied to that profile.
    if (e.childName && x.childName.toLowerCase() !== e.childName.toLowerCase())
      e.set("childId", undefined);
    e.childName = x.childName;
  }
  const read = x as Record<string, unknown>;
  for (const [field, detail] of Object.entries({ ...TEXT_DETAILS, ...CHOICE_DETAILS })) {
    const value = read[detail!.prop];
    if (typeof value === "string" && value && can(field as Field)) store(e)[detail!.prop] = value;
  }
}

/** What the model would have read, when it could not be asked: the answer to the question put. */
function fallback(hint: ExtractHint, said: string): Extracted {
  if (hint === "city") {
    const city = parseCity(said);
    return city ? { city } : {};
  }
  if (hint === "age") {
    const age = parseAge(said);
    return age !== undefined ? { age } : {};
  }
  const choice = CHOICE_DETAILS[hint as Field];
  if (choice) {
    const value = choice.parse(said);
    return value ? ({ [choice.prop]: value } as Extracted) : {};
  }
  const text = TEXT_DETAILS[hint as Field];
  if (text) {
    const value =
      text.skippable && SKIP_WORDS.test(said.trim()) ? undefined : plain(said, text.max);
    return value ? ({ [text.prop]: value } as Extracted) : {};
  }
  // Without the reader a sport is only taken from a short answer: a whole sentence is not a sport.
  if (hint === "sport" && wordsOf(said).length > MAX_SPORT_WORDS) return {};
  const value = plain(said, hint === "sport" ? 40 : 240);
  if (!value) return {};
  if (hint === "sport") return { sport: value };
  if (hint === "experience") return { playingContext: value };
  if (hint === "goal") return { goal: value };
  return {};
}

const knownOf = (e: WhatsAppEnquiryDocument): Extracted => {
  const known: Record<string, unknown> = {
    ...(e.childAge !== undefined ? { age: e.childAge } : {}),
    ...(e.sport ? { sport: e.sport } : {}),
    ...(e.city ? { city: e.city } : {}),
    ...(e.playingContext ? { playingContext: e.playingContext } : {}),
    ...(e.objective ? { goal: e.objective } : {}),
  };
  for (const detail of [...Object.values(TEXT_DETAILS), ...Object.values(CHOICE_DETAILS)]) {
    const value = store(e)[detail!.prop];
    if (value) known[detail!.prop] = value;
  }
  return known as Extracted;
};

async function read(
  deps: AdaptiveDeps,
  said: string,
  hint: ExtractHint,
  e: WhatsAppEnquiryDocument
): Promise<Extracted> {
  try {
    return await callExtractor(deps, e.phoneHash, { text: said, hint, known: knownOf(e) });
  } catch (err) {
    log.warn(`could not read the message, using the plain answer: ${String(err).slice(0, 160)}`);
    return fallback(hint, said);
  }
}

/** The most words a typed answer to "which sport" may have, when the reader could not be asked. */
const MAX_SPORT_WORDS = 4;

/** A summary line for a detail, or nothing when the request does not hold it. */
const lineFor = (
  e: WhatsAppEnquiryDocument,
  field: Field,
  words: IntakeCopy = copy()
): string | null => {
  const choice = CHOICE_DETAILS[field];
  if (choice) {
    const value = store(e)[choice.prop];
    return value
      ? `${words.labels[choice.prop] ?? choice.label}: ${words.display[value] ?? value}`
      : null;
  }
  const text = TEXT_DETAILS[field];
  const value = text && store(e)[text.prop];
  return text && value ? `${words.labels[text.prop] ?? text.label}: ${value}` : null;
};

/** The request in the parent's words (or in English, for the team), one detail to a line. */
const summaryFor = (e: WhatsAppEnquiryDocument, words: IntakeCopy = copy()): string =>
  [
    e.childName || e.childAge !== undefined
      ? `${words.summary.child}: ${[
          e.childName,
          e.childAge !== undefined ? words.summary.yearsOld(e.childAge) : null,
        ]
          .filter(Boolean)
          .join(", ")}`
      : null,
    e.sport ? `${words.summary.sport}: ${e.sport}` : null,
    e.city || e.area
      ? `${words.summary.location}: ${[e.area, e.city].filter(Boolean).join(", ")}`
      : null,
    lineFor(e, "grade", words),
    lineFor(e, "admission", words),
    lineFor(e, "state", words),
    lineFor(e, "timing", words),
    lineFor(e, "format", words),
    lineFor(e, "hours", words),
    lineFor(e, "budget", words),
    lineFor(e, "support", words),
    lineFor(e, "targets", words),
    e.playingContext ? `${words.summary.playingContext}: ${e.playingContext}` : null,
    e.objective ? `${words.summary.request}: ${e.objective}` : null,
  ]
    .filter(Boolean)
    .join("\n");

const confirmReply = (e: WhatsAppEnquiryDocument): IntakeReply => {
  const words = copy();
  return {
    reply: `${words.summary.header}\n${summaryFor(e, words)}\n\n${words.summary.correct}`,
    buttons: confirmButtons(),
  };
};

/** One line for the team's list: what was asked and who it is for. Always English. */
const teamSummary = (e: WhatsAppEnquiryDocument, category: EnquiryCategory): string =>
  `${CATEGORY_LABEL[category]}. ${summaryFor(e, INTAKE_COPY.en).replace(/\n/g, ". ").replace("Your request: ", "Wants: ")}`.slice(
    0,
    600
  );

/** Where to go next: the next question, or the summary once nothing useful is missing. */
async function moveOn(
  e: WhatsAppEnquiryDocument,
  category: EnquiryCategory,
  asked: AdaptiveAsking[],
  startedAt: Date,
  now: Date
): Promise<IntakeReply> {
  // A parent describing a problem with their own account, registration or payment is not asked
  // about the child's sport, age or city: only a person can help, and the summary is their words.
  const next = PERSONAL_CASE.test(e.question) ? null : nextQuestion(e, category, asked);
  e.intake = {
    step: "needs",
    startedAt,
    retries: 0,
    adaptive: {
      asking: next ?? "confirm",
      category,
      asked: next ? [...asked, next] : asked,
    },
  };
  e.lastMessageAt = now;
  await e.save();
  if (!next) return confirmReply(e);
  const buttons = buttonsFor(next);
  return { reply: questionFor(category, next, e.city), ...(buttons ? { buttons } : {}) };
}

/**
 * A parent the team has written to is talking to the team: what they write belongs to that
 * conversation, not to new questions.
 */
async function inTeamThread(phoneHash: string, now: Date): Promise<boolean> {
  return Boolean(
    await WhatsAppEnquiry.exists({
      phoneHash,
      closed: { $ne: true },
      lastTeamMessageAt: { $gte: new Date(now.getTime() - TEAM_THREAD_MS) },
    })
  );
}

/** The request this parent confirmed within the last day and has not closed, if any. */
async function recentConfirmed(
  phoneHash: string,
  now: Date
): Promise<WhatsAppEnquiryDocument | null> {
  return WhatsAppEnquiry.findOne({
    phoneHash,
    closed: { $ne: true },
    confirmedAt: { $gte: new Date(now.getTime() - ENQUIRY_IDLE_MS) },
  }).sort({ confirmedAt: -1 });
}

const LATE_INFO_ALERT_GAP_MS = 60 * 60 * 1000;

/**
 * More details after a request went to the team: they stay on the same request, the conversation
 * the team reads shows them, and the team is emailed, at most once an hour so a parent sending
 * several short messages does not send several emails.
 */
async function attachLateInfo(
  e: WhatsAppEnquiryDocument,
  said: string,
  now: Date
): Promise<IntakeReply> {
  const claimed = await WhatsAppEnquiry.findOneAndUpdate(
    {
      _id: e._id,
      $or: [
        { lateInfoAt: { $exists: false } },
        { lateInfoAt: { $lt: new Date(now.getTime() - LATE_INFO_ALERT_GAP_MS) } },
      ],
    },
    { $set: { lateInfoAt: now } },
    { new: true }
  );
  if (claimed) await queueLateInfoAlert(claimed, plain(said, 500) ?? said.slice(0, 500));
  return {
    reply: copy().lateInfo(e.reference),
  };
}

/**
 * Puts what the account's child profile holds on the enquiry, only where the parent has not
 * already said it: the parent's own words always win over an old profile. Returns the line that
 * tells the parent what was taken from it, or nothing when it held nothing new.
 */
function fillFromProfile(
  e: WhatsAppEnquiryDocument,
  child: AccountChild,
  city: string | undefined
): string {
  e.childName = child.name;
  e.childId = child.id;
  const taken: string[] = [];
  const words = copy();
  if (e.childAge === undefined && child.age !== undefined) {
    e.childAge = child.age;
    taken.push(words.summary.yearsOld(child.age));
  }
  if (!e.sport && child.sport) {
    e.sport = child.sport;
    taken.push(child.sport);
  }
  let takenCity: string | undefined;
  if (!e.city && city) {
    e.city = city;
    takenCity = city;
  }
  if (!taken.length && !takenCity) return "";
  return words.profile(child.name, taken, takenCity);
}

/** The first question, behind a line on what it is about and, for an account, what it already knows. */
function opening(category: EnquiryCategory, from: string, reply: IntakeReply): IntakeReply {
  // The summary has no intro: the parent has already been through the questions. A question
  // with buttons (group or one-to-one) is still a first question and gets its intro.
  if (reply.reply.startsWith(copy().summary.header)) {
    return from ? { ...reply, reply: `${from}\n\n${reply.reply}` } : reply;
  }
  const intro = copy().intro[category];
  const body = intro ? `${intro}\n${reply.reply}` : reply.reply;
  return { ...reply, reply: from ? `${from}\n\n${body}` : body };
}

/**
 * Starts the questions on a topic the parent has chosen or named. `extracted` is what their first
 * message already said, and `userId` the account the number belongs to, if any, whose child
 * profile fills in what would otherwise be asked.
 */
async function begin(
  phoneHash: string,
  said: string,
  category: EnquiryCategory,
  extracted: Extracted,
  userId: string | undefined,
  now: Date
): Promise<IntakeReply> {
  // Looked up without creating one: `currentEnquiry` opens an enquiry when there is none, which
  // would leave an empty one behind every time.
  const latest = await WhatsAppEnquiry.findOne({
    phoneHash,
    closed: false,
    lastMessageAt: { $gte: new Date(now.getTime() - ENQUIRY_IDLE_MS) },
  }).sort({ lastMessageAt: -1 });
  // Only a request this flow itself started on the same topic is picked up again (a parent who
  // let the questions lapse and came back). An ordinary chat enquiry is never reused: it holds
  // another question, and whatever the assistant noted on it may be about another child.
  const reusable =
    latest !== null &&
    latest.category === category &&
    latest.followUpStatus === "none" &&
    !latest.confirmedAt;
  const e = reusable && latest ? latest : await newEnquiry(phoneHash, said, now);
  e.category = category;
  apply(e, extracted, "all");

  let from = "";
  if (userId) {
    const account = await accountChildren(userId, now).catch(() => null);
    const kids = account?.children ?? [];
    const child =
      namedIn(said, kids) ??
      (kids.length > 1 ? relativeChild(said, kids) : undefined) ??
      (kids.length === 1 ? kids[0] : undefined);
    if (child) {
      from = fillFromProfile(e, child, account?.city);
    } else if (kids.length > 1) {
      e.intake = {
        step: "needs",
        startedAt: now,
        retries: 0,
        childOptions: kids.map((k) => k.id),
        adaptive: { asking: "child", category, asked: [] },
      };
      e.lastMessageAt = now;
      await e.save();
      return {
        reply: `${copy().intro[category] ? `${copy().intro[category]}\n` : ""}${copy().whichChild(kids.map((k) => k.name).join(", "))}`,
        buttons: childButtons(kids),
      };
    }
  }
  return opening(category, from, await moveOn(e, category, [], now, now));
}

/**
 * Starts the questions from a message the parent typed, when it is a new request this flow
 * handles. Returns null for anything else, and the chat carries on as before.
 */
export async function startAdaptive(
  phoneHash: string,
  said: string,
  userId: string | undefined,
  deps: AdaptiveDeps = {},
  now: Date = new Date()
): Promise<IntakeReply | null> {
  if (!adaptiveIntakeEnabled()) return null;
  if (await inTeamThread(phoneHash, now)) return null;
  const recent = await recentConfirmed(phoneHash, now);

  let x: Extracted | null = null;
  try {
    x = await callExtractor(deps, phoneHash, { text: said, hint: "opening", known: {} });
  } catch (err) {
    log.warn(`could not read the first message: ${String(err).slice(0, 160)}`);
  }

  // After a confirmed request, a message is more of the same request unless it is clearly about
  // something else. If the reader could not tell, it stays with the request it follows.
  const separate = Boolean(
    x?.category && x.category !== "other" && recent && x.category !== recent.category
  );
  if (recent && !separate) {
    return recent.answeredBy === "team" ? attachLateInfo(recent, said, now) : null;
  }

  // A message the reader cannot place ("ok", "thanks") is not a new request: the chat carries on.
  if (!x?.category || x.category === "other") return null;
  return begin(phoneHash, said, x.category, x, userId, now);
}

/**
 * Starts the questions from a tapped menu row or button, where the topic is already chosen and
 * the model has nothing to read. Returns null while the flag is off.
 */
export async function startAdaptiveTopic(
  phoneHash: string,
  question: string,
  category: EnquiryCategory,
  userId: string | undefined,
  now: Date = new Date()
): Promise<IntakeReply | null> {
  if (!adaptiveIntakeEnabled()) return null;
  return begin(phoneHash, question, category, {}, userId, now);
}

const CHANGE = /^(change|change something|no|nope|wrong|not correct|incorrect|nahi|nahin)[.!]*$/i;

/** "Change something", or a short message that says to change, such as "tap Change something". */
const asksToChange = (said: string): boolean =>
  CHANGE.test(said) || (wordsOf(said).length <= 4 && wordsOf(said).includes("change"));

const wordsOf = (said: string): string[] => said.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];

/** Words that open an agreement, in English, Hinglish and Hindi script. */
const AGREE_WORDS = new Set([
  ...["yes", "y", "yeah", "yep", "yup", "ya", "correct", "right", "sahi", "theek", "thik"],
  ...["ok", "okay", "confirm", "confirmed", "done", "haan", "han", "haa", "ha", "ji", "bilkul"],
  ...["हाँ", "हां", "हा", "जी", "सही", "ठीक", "बिल्कुल", "ओके"],
]);
/** Words that say the summary is not right, when they come near the start of the message. */
const DISAGREE_WORDS = new Set([
  ...["no", "not", "nope", "nahi", "nahin", "nhi", "wrong", "galat", "incorrect", "change"],
  ...["badlo", "badal", "नहीं", "नही", "गलत", "बदलो", "बदलें"],
]);
/** How far into a message a disagreeing word still counts: later ones are part of the story told. */
const DISAGREE_WINDOW = 6;
/** A message longer than this after a Yes carries something the team should also read. */
const BARE_YES_WORDS = 5;

/**
 * A typed Yes: it opens with an agreeing word and does not say anything is wrong. "Yes, correct.
 * But when will you reply?" is a Yes with a question after it, not a correction.
 */
export function isAffirmation(said: string): boolean {
  const words = wordsOf(said);
  return (
    words.length > 0 &&
    AGREE_WORDS.has(words[0]!) &&
    !words.slice(0, DISAGREE_WINDOW).some((w) => DISAGREE_WORDS.has(w))
  );
}

const YOUNGER =
  /\b(chhot[iae]|chot[iae]|younger|youngest|smaller|small one|little one)\b|छोट[ीाे]/i;
const OLDER = /\b(badi|bada|bade|elder|older|oldest|eldest|bigger)\b|बड़[ीाे]|बड[ीाे]/i;

/** The youngest or the oldest child, when the parent points at one that way and the ages differ. */
export function relativeChild(said: string, kids: AccountChild[]): AccountChild | undefined {
  const aged = kids.filter((k) => k.age !== undefined).sort((a, b) => a.age! - b.age!);
  const first = aged[0];
  const last = aged[aged.length - 1];
  if (!first || !last || first.age === last.age) return undefined;
  if (YOUNGER.test(said) && !OLDER.test(said)) return first;
  if (OLDER.test(said) && !YOUNGER.test(said)) return last;
  return undefined;
}

const FOLLOW_UP_KIND = { coaching: "coach", tournaments: "tournaments" } as const;

/** The request as a sentence for the assistant, once the parent has confirmed the details. */
const TOPIC_ASK: Record<EnquiryCategory, string> = {
  sport: "Help me choose the right sport for my child.",
  start: "Help my child get started or improve in a sport.",
  coaching: "Help me find a coach or academy for my child.",
  tournaments: "Help me with tournaments and rankings for my child.",
  pathway: "Show me the sports career pathway for my child.",
  scholarships: "Help me with scholarships and sponsorships for my child.",
  admissions: "Help me with school and college admissions through sport for my child.",
  fitness: "Help me with fitness and sports support for my child.",
  other: "Help me with what I asked.",
};

/** What the parent confirmed, put to the assistant so it answers this and does not ask again. */
function requestForAssistant(e: WhatsAppEnquiryDocument, category: EnquiryCategory): string {
  const known = [
    e.childAge !== undefined ? `${e.childAge} years old` : null,
    e.sport,
    e.city ? `lives in ${e.city}` : null,
    e.playingContext ? `so far: ${e.playingContext}` : null,
    e.objective ? `wants: ${e.objective}` : null,
  ].filter(Boolean);
  return `${TOPIC_ASK[category]}${e.childName ? ` The child is ${e.childName}.` : ""} Details I gave: ${known.join(", ") || "none"}. These are already saved, so do not save or repeat them back. Answer from what you know; if you do not know, say so plainly in one sentence.`;
}

async function finalize(
  e: WhatsAppEnquiryDocument,
  deps: AdaptiveDeps,
  now: Date
): Promise<IntakeReply> {
  const category = e.intake?.adaptive?.category ?? e.category ?? "other";
  const said = [e.question, e.objective].filter(Boolean).join(". ");
  const { route } = await chooseRoute(category, said, deps);

  if (route === "assistant") {
    // Known well enough to answer now. Nothing goes to the team; the parent can still ask for it.
    e.set("intake", undefined);
    e.confirmedAt = now;
    e.answeredBy = "assistant";
    e.lastMessageAt = now;
    await e.save();
    return { reply: "", continueWith: requestForAssistant(e, category), offerTeam: true };
  }

  e.set("intake", undefined);
  e.confirmedAt = now;
  e.answeredBy = "team";
  e.lastMessageAt = now;
  await e.save();
  // The team hears about it here, in code, or "within 24 hours" is a promise nobody sees.
  const result = await requestFollowUp(e.phoneHash, e.question, {
    kind: FOLLOW_UP_KIND[category as keyof typeof FOLLOW_UP_KIND] ?? "other",
    summary: teamSummary(e, category),
    refresh: true,
  });
  return { reply: acknowledgement(result.reference, category), forwarded: true };
}

/** A parent saying the request is for a child other than the one on their account. */
const ANOTHER_CHILD =
  /\b(someone|somebody|some one|one) else\b|\banother (child|kid|boy|girl|person)\b|\b(friend|neighbou?r|cousin|nephew|niece|relative|colleague|sister|brother)(['’]?s)?\b.{0,20}\b(son|daughter|child|kid|boy|girl)\b|\bnot for (my (son|daughter|child)|him|her)\b|\bfor (a |my )?(friend|neighbou?r|cousin|nephew|niece)\b/i;

/**
 * Drops everything the request held about the first child (name, age, sport, city, and the link
 * that would let an answer be written back to a profile), then reads the message afresh and
 * carries on with the questions. A message that says nothing about the other child gets one open
 * question for the lot, not a question per detail.
 */
async function switchToAnotherChild(
  e: WhatsAppEnquiryDocument,
  category: EnquiryCategory,
  said: string,
  startedAt: Date,
  deps: AdaptiveDeps,
  now: Date
): Promise<IntakeReply> {
  const previous = e.childName;
  for (const field of [
    "childName",
    "childId",
    "childAge",
    "sport",
    "city",
    "playingContext",
    "objective",
  ] as const) {
    e.set(field, undefined);
  }
  apply(e, await read(deps, said, "opening", e), "all");
  const next = await moveOn(e, category, [], startedAt, now);
  const lead = previous ? copy().notFor(previous) : copy().forSomeoneElse;
  const told = Boolean(e.childName || e.sport || e.childAge !== undefined);
  // The next field the intake waits for stays saved, so the parent's answer fills every detail
  // it holds, not only that one.
  if (!told) return { reply: `${lead}\n${copy().whoIsItFor}` };
  return { ...next, reply: `${lead}\n${next.reply}` };
}

/** A correction that changed the sport: the same sport named in the words kept is changed too. */
function renameSport(e: WhatsAppEnquiryDocument, oldSport: string | undefined): void {
  if (!oldSport || !e.sport || oldSport.toLowerCase() === e.sport.toLowerCase()) return;
  const old = new RegExp(oldSport.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
  const now = e.sport.toLowerCase();
  if (e.objective) e.objective = e.objective.replace(old, now);
  if (e.playingContext) e.playingContext = e.playingContext.replace(old, now);
}

/**
 * Takes the parent's message as the answer to what the intake is waiting for and returns what to
 * say next. `replyId` is set when they tapped a button instead of typing.
 */
export async function answerAdaptive(
  e: WhatsAppEnquiryDocument,
  said: string,
  replyId: string | null | undefined,
  deps: AdaptiveDeps = {},
  now: Date = new Date()
): Promise<IntakeReply> {
  const intake = e.intake!;
  const state = intake.adaptive!;
  const answer = said.trim();
  const keep = { category: state.category, asked: state.asked };

  // The profile was filled in for the account's own child; a parent who says the request is for
  // someone else gets a clean start, not the profile child's sport and age on another child.
  // The same when there is no profile but the request already holds a first child. At the summary
  // a correction does the job (it keeps what was said about the rest).
  const holdsChild = Boolean(e.childId || e.childName || e.childAge !== undefined || e.sport);
  const asksQuestion =
    state.asking !== "child" && state.asking !== "confirm" && state.asking !== "fix";
  if (asksQuestion && holdsChild && ANOTHER_CHILD.test(answer)) {
    return switchToAnotherChild(e, state.category, answer, intake.startedAt, deps, now);
  }

  if (state.asking === "child") {
    // Which child: a tap, or a name typed. Not recognising it is not worth another question; the
    // questions just carry on without the profile.
    const options = intake.childOptions ?? [];
    const owner = await Player.findById(options[0])
      .select("userId")
      .lean()
      .catch(() => null);
    const account = owner
      ? await accountChildren(String(owner.userId), now).catch(() => null)
      : null;
    const kids = (account?.children ?? []).filter((k) => options.includes(k.id));
    const tapped = replyId?.startsWith(CHILD_ID) ? replyId.slice(CHILD_ID.length) : null;
    const child =
      (tapped ? kids.find((k) => k.id === tapped) : undefined) ??
      namedIn(answer, kids) ??
      relativeChild(answer, kids);
    const from = child ? fillFromProfile(e, child, account?.city) : "";
    const next = await moveOn(e, state.category, state.asked, intake.startedAt, now);
    return opening(state.category, from, next);
  }

  if (state.asking === "confirm") {
    if (replyId === ADAPTIVE_YES_ID || isAffirmation(answer)) {
      const done = await finalize(e, deps, now);
      // "Yes, correct. But when will you reply?": the confirmation counts, and what follows it
      // reaches the team the way any later detail does.
      if (!replyId && done.forwarded && wordsOf(answer).length > BARE_YES_WORDS) {
        await queueLateInfoAlert(e, plain(answer, 500) ?? answer.slice(0, 500)).catch((err) =>
          log.warn(
            `could not alert the team to the words after a Yes: ${String(err).slice(0, 120)}`
          )
        );
      }
      return done;
    }
    if (replyId === ADAPTIVE_CHANGE_ID || asksToChange(answer)) {
      e.intake = {
        step: "needs",
        startedAt: intake.startedAt,
        retries: 0,
        adaptive: { ...keep, asking: "fix" },
      };
      e.lastMessageAt = now;
      await e.save();
      return { reply: copy().fix };
    }
    // Typed in place of tapping: treat it as the correction it almost certainly is.
  }

  if (state.asking === "confirm" || state.asking === "fix") {
    const before = summaryFor(e);
    const oldSport = e.sport;
    apply(e, await read(deps, answer, "fix", e), "all");
    renameSport(e, oldSport);
    e.intake = {
      step: "needs",
      startedAt: intake.startedAt,
      retries: 0,
      adaptive: { ...keep, asking: "confirm" },
    };
    e.lastMessageAt = now;
    await e.save();
    // The same summary again would read as being ignored; say so and offer the two ways out.
    if (summaryFor(e) === before)
      return { reply: copy().nothingChanged, buttons: confirmButtons() };
    return confirmReply(e);
  }

  const field = state.asking;
  // A tap on an answer, or a pass on something skippable, needs no reading.
  const shortcut = shortcutFor(field, replyId, answer);
  if (shortcut) {
    if (shortcut !== "skip") store(e)[shortcut.prop] = shortcut.value;
    return moveOn(e, state.category, state.asked, intake.startedAt, now);
  }
  apply(e, await read(deps, answer, field, e), [field]);
  return moveOn(e, state.category, state.asked, intake.startedAt, now);
}

/**
 * A second tap on "Yes, correct" after the summary was confirmed: the parent is told the same
 * thing again, and nothing is sent to the team twice.
 */
export async function acknowledgeAgain(
  phoneHash: string,
  now: Date = new Date()
): Promise<IntakeReply | null> {
  const e = await WhatsAppEnquiry.findOne({
    phoneHash,
    confirmedAt: { $gte: new Date(now.getTime() - TEAM_REPLY_PROMISE_MS) },
  })
    .sort({ confirmedAt: -1 })
    .select("reference category answeredBy")
    .lean();
  if (!e) return null;
  // An answered request was not promised to the team, so it must not be told it was.
  if (e.answeredBy === "assistant") {
    return {
      reply: copy().alreadyDone,
    };
  }
  return { reply: acknowledgement(e.reference, e.category) };
}
