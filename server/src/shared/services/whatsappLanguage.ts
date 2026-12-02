import { AsyncLocalStorage } from "node:async_hooks";
import { WhatsAppConversation } from "../../client/models/WhatsAppConversation";
import type { ReplyButton } from "./whatsappInteractive";

/**
 * The language a parent chose to chat in: English, Hindi or Punjabi. Asked once, on first contact,
 * remembered with the conversation (so STOP and the 90-day expiry remove it too), and changeable by
 * typing "language".
 *
 * Every fixed line the parent reads is written once per language and picked here by the language
 * of the message being answered. That language travels with the call, not through every function's
 * parameters: `runInLanguage` sets it for one answer and `currentLanguage` reads it, so code
 * outside an answer (tests, scripts) is English.
 *
 * Switched on with WHATSAPP_LANGUAGE_CHOICE=on. Off, nobody is asked and everything is English.
 */
export const LANGUAGES = ["en", "hi", "pa"] as const;
export type Language = (typeof LANGUAGES)[number];
export const DEFAULT_LANGUAGE: Language = "en";

export const languageChoiceEnabled = (): boolean => process.env.WHATSAPP_LANGUAGE_CHOICE === "on";

const inLanguage = new AsyncLocalStorage<Language>();

/** Runs one answer in a language; everything it calls reads it with `currentLanguage`. */
export const runInLanguage = <T>(language: Language, work: () => T): T =>
  inLanguage.run(language, work);

export const currentLanguage = (): Language => inLanguage.getStore() ?? DEFAULT_LANGUAGE;

/** The text for the current language. English is what a missing translation falls back to. */
export const pick = <T>(texts: { en: T; hi?: T; pa?: T }): T =>
  texts[currentLanguage()] ?? texts.en;

// ─── The question ─────────────────────────────────────────────────────────────

const LANGUAGE_ID = "lang_";

/** Button titles are at most 20 characters, and each is written in its own script. */
export const LANGUAGE_BUTTONS: ReplyButton[] = [
  { id: `${LANGUAGE_ID}en`, title: "English" },
  { id: `${LANGUAGE_ID}hi`, title: "हिन्दी" },
  { id: `${LANGUAGE_ID}pa`, title: "ਪੰਜਾਬੀ" },
];

export const LANGUAGE_PROMPT =
  "Which language would you like to chat in?\nआप किस भाषा में बात करना चाहेंगे?\nਤੁਸੀਂ ਕਿਸ ਭਾਸ਼ਾ ਵਿੱਚ ਗੱਲ ਕਰਨਾ ਚਾਹੋਗੇ?";

/** Said right after a language is picked from the "language" request, in the language picked. */
export const LANGUAGE_SET: Record<Language, string> = {
  en: "Done, we'll chat in English.",
  hi: "ठीक है, अब हम हिन्दी में बात करेंगे।",
  pa: "ਠੀਕ ਹੈ, ਹੁਣ ਅਸੀਂ ਪੰਜਾਬੀ ਵਿੱਚ ਗੱਲ ਕਰਾਂਗੇ।",
};

/**
 * Added to the assistant's instructions so its own words come back in the chosen language. English
 * adds nothing. Names, links and numbers are left as they are, and the way to switch is typing
 * "language", which is handled before the assistant sees the message.
 */
export const LANGUAGE_ADDENDUM: Record<Language, string> = {
  en: "",
  hi: `

## Language
The parent chose Hindi. Reply in Hindi, written in Devanagari script, in simple everyday words a parent would use. Keep names (PowerMySport, AITA, tournaments, academies, people), links, dates and numbers as they are. Even if the parent writes in English or Hinglish, reply in Hindi. If they ask to change language, tell them to type "language".`,
  pa: `

## Language
The parent chose Punjabi. Reply in Punjabi, written in Gurmukhi script, in simple everyday words a parent would use. Keep names (PowerMySport, AITA, tournaments, academies, people), links, dates and numbers as they are. Even if the parent writes in English, Hindi or Roman Punjabi, reply in Punjabi. If they ask to change language, tell them to type "language".`,
};

// ─── Reading what the parent typed ───────────────────────────────────────────

const wordsOf = (text: string): string[] => text.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];

/** The language a tapped button stands for. */
export function languageFromReply(replyId: string | null | undefined): Language | undefined {
  const id = replyId?.startsWith(LANGUAGE_ID) ? replyId.slice(LANGUAGE_ID.length) : undefined;
  return LANGUAGES.find((l) => l === id);
}

const NAMES: Record<Language, string[]> = {
  en: ["english", "angrezi", "अंग्रेज़ी", "अंग्रेजी", "ਅੰਗਰੇਜ਼ੀ", "ਅੰਗਰੇਜੀ"],
  hi: ["hindi", "हिन्दी", "हिंदी", "ਹਿੰਦੀ", "ਹਿਂਦੀ"],
  pa: ["punjabi", "panjabi", "पंजाबी", "ਪੰਜਾਬੀ"],
};

/** The most words a typed language answer may have: a sentence that mentions one is not a choice. */
const MAX_LANGUAGE_WORDS = 3;

/** The language named in a short typed answer, in any of the three scripts. */
export function languageFromText(text: string | null | undefined): Language | undefined {
  const words = wordsOf(text ?? "");
  if (!words.length || words.length > MAX_LANGUAGE_WORDS) return undefined;
  return LANGUAGES.find((l) => NAMES[l].some((name) => words.includes(name)));
}

const LANGUAGE_WORDS = ["language", "bhasha", "bhaasha", "भाषा", "ਭਾਸ਼ਾ"];

/** "language", "change language", "भाषा बदलें": short, so a question that mentions it is not one. */
export function wantsLanguageChange(text: string | null | undefined): boolean {
  const words = wordsOf(text ?? "");
  return (
    words.length > 0 &&
    words.length <= MAX_LANGUAGE_WORDS &&
    words.some((w) => LANGUAGE_WORDS.includes(w))
  );
}

// ─── What is kept ─────────────────────────────────────────────────────────────

export interface LanguageState {
  language?: Language;
  /** The language question is open: the next typed language is an answer to it. */
  asked: boolean;
  /** The parent's first message, kept until they choose, then answered. */
  heldText?: string;
  /** Nothing has been said in this chat yet, so the first-contact notice is still owed. */
  untouched: boolean;
}

const MAX_HELD_CHARS = 1000;

export async function languageState(phoneHash: string): Promise<LanguageState> {
  const doc = await WhatsAppConversation.findOne({ phoneHash })
    .select("language awaitingLanguage messages")
    .lean();
  return {
    asked: Boolean(doc?.awaitingLanguage),
    ...(doc?.language ? { language: doc.language } : {}),
    ...(doc?.awaitingLanguage?.text ? { heldText: doc.awaitingLanguage.text } : {}),
    untouched: !doc?.messages?.length,
  };
}

/** Keeps the parent's message while the language is asked for. The newest one replaces the last. */
export async function holdForLanguage(phoneHash: string, text: string | undefined): Promise<void> {
  await WhatsAppConversation.updateOne(
    { phoneHash },
    {
      $set: {
        awaitingLanguage: {
          ...(text ? { text: text.slice(0, MAX_HELD_CHARS) } : {}),
          since: new Date(),
        },
      },
    },
    { upsert: true }
  );
}

/** Saves the choice and clears the held message. Returns what was held, if anything. */
export async function chooseLanguage(
  phoneHash: string,
  language: Language
): Promise<string | undefined> {
  const before = await WhatsAppConversation.findOneAndUpdate(
    { phoneHash },
    { $set: { language }, $unset: { awaitingLanguage: "" } },
    { upsert: true }
  )
    .select("awaitingLanguage")
    .lean();
  return before?.awaitingLanguage?.text;
}
