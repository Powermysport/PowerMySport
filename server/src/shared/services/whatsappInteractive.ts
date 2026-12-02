/**
 * The tappable parts of the WhatsApp flow: the welcome menu, the "what next" list, the feedback
 * buttons and the link button. All pure, so what a parent can tap and what it means is pinned in
 * one place and tested without sending anything.
 *
 * Limits that shape this file (Meta's): a button title is at most 20 characters and a message has
 * at most 3 buttons; a list row title is at most 24 characters, a list at most 10 rows, its
 * button label at most 20; an interactive body is at most 1024 characters.
 */

import { isGenericWhatsAppOpener } from "@powermysport/shared-types";
import { currentLanguage, pick } from "./whatsappLanguage";
import {
  FOLLOW_UP_WHAT_WORDS,
  LINK_LABEL_DEFAULT,
  LINK_LABEL_WORDS,
  NEXT_STEP_ROW_WORDS,
  TEXT,
  WELCOME_ROW_WORDS,
  rowsIn,
  t,
} from "./whatsappCopy";

export interface ListRow {
  id: string;
  title: string;
  description?: string;
}

export interface ReplyButton {
  id: string;
  title: string;
}

export const WELCOME_BODY = TEXT.welcomeBody.en;
export const WELCOME_BUTTON = TEXT.welcomeButton.en;

/** The prompt for a menu that follows a short reply from the assistant, not the full welcome. */
export const TOPIC_MENU_BODY = TEXT.topicMenuBody.en;

export const WELCOME_ROWS: ListRow[] = rowsIn(WELCOME_ROW_WORDS, "en");

/** The same text in the language of the answer being written (English when none was chosen). */
export const welcomeBody = (): string => t("welcomeBody");
export const welcomeButton = (): string => t("welcomeButton");
export const topicMenuBody = (): string => t("topicMenuBody");
export const welcomeRows = (): ListRow[] => rowsIn(WELCOME_ROW_WORDS, currentLanguage());

export const NEXT_STEPS_BODY = TEXT.nextStepsBody.en;
export const NEXT_STEPS_BUTTON = TEXT.nextStepsButton.en;
export const NEXT_STEP_ROWS: ListRow[] = rowsIn(NEXT_STEP_ROW_WORDS, "en");
export const nextStepsBody = (): string => t("nextStepsBody");
export const nextStepsButton = (): string => t("nextStepsButton");
export const nextStepRows = (): ListRow[] => rowsIn(NEXT_STEP_ROW_WORDS, currentLanguage());

export const FEEDBACK_BODY = TEXT.feedbackBody.en;
export const FEEDBACK_BUTTONS: ReplyButton[] = [
  { id: "fb_helpful", title: TEXT.feedbackYes.en },
  { id: "fb_not_helpful", title: TEXT.feedbackNo.en },
];
export const feedbackBody = (): string => t("feedbackBody");
export const feedbackButtons = (): ReplyButton[] => [
  { id: "fb_helpful", title: t("feedbackYes") },
  { id: "fb_not_helpful", title: t("feedbackNo") },
];

export const FEEDBACK_THANKS_HELPFUL = TEXT.feedbackThanksHelpful.en;
export const FEEDBACK_THANKS_NOT_HELPFUL = TEXT.feedbackThanksNotHelpful.en;
export const feedbackThanksHelpful = (): string => t("feedbackThanksHelpful");
export const feedbackThanksNotHelpful = (): string => t("feedbackThanksNotHelpful");

/**
 * The way to a person, offered wherever the assistant cannot help: after "Not really", at the
 * daily limit, after an error. A tap is recorded for the team in code, with no model call, so it
 * works even when the model is down or the day's messages are used up.
 */
export const ASK_TEAM_ID = "ask_team";
export const ASK_TEAM_BUTTON: ReplyButton = { id: ASK_TEAM_ID, title: TEXT.askTeamButton.en };
export const askTeamButton = (): ReplyButton => ({ id: ASK_TEAM_ID, title: t("askTeamButton") });

/** Under an answer to a request the parent confirmed, for whatever the answer did not cover. */
export const TEAM_OFFER_BODY = TEXT.teamOfferBody.en;
export const teamOfferBody = (): string => t("teamOfferBody");

/**
 * What a tap means. Most taps are a question for the assistant, sent in a sentence it can act on
 * (the bare row title reads as a heading, not a request). Closing and feedback are decided here,
 * with no model call, so they are instant, cost nothing and cannot be talked out of.
 */
export type Intent =
  | { kind: "ask"; text: string }
  | { kind: "followup"; assistance: "coach" | "expert" | "team"; text: string }
  | { kind: "done" }
  | { kind: "feedback"; value: "helpful" | "not_helpful" };

const ASK: Record<string, string> = {
  menu_sport: "I need help choosing the right sport for my child.",
  menu_start: "I want help getting started or improving in a sport.",
  menu_tournaments: "I have a question about tournaments and rankings.",
  menu_pathway: "I want to understand sports career pathways for my child.",
  menu_scholarships: "I want help with scholarships and sponsorships for my child.",
  menu_admissions: "I want help with school and college admissions through sport for my child.",
  menu_fitness: "I want help with fitness or sports support for my child.",
  menu_other: "I have something else to ask.",
  next_tournaments: "Help me explore tournaments or competitions for my child.",
  next_question: "I have another question.",
};

export function intentForReply(replyId: string | null | undefined): Intent | null {
  if (!replyId) return null;
  if (replyId === "next_done") return { kind: "done" };
  if (replyId === "fb_helpful") return { kind: "feedback", value: "helpful" };
  if (replyId === "fb_not_helpful") return { kind: "feedback", value: "not_helpful" };
  // Help the assistant cannot give from here: the tap is the request, so it is recorded for the
  // team straight away instead of being talked about first.
  if (replyId === "next_coach") {
    return {
      kind: "followup",
      assistance: "coach",
      text: "I'd like help finding a coach or academy for my child.",
    };
  }
  if (replyId === ASK_TEAM_ID) {
    return {
      kind: "followup",
      assistance: "team",
      text: "I'd like to talk to someone from the PowerMySport team.",
    };
  }
  if (replyId === "next_expert") {
    return {
      kind: "followup",
      assistance: "expert",
      text: "I'd like to speak to a sports expert.",
    };
  }
  const text = ASK[replyId];
  return text ? { kind: "ask", text } : null;
}

/**
 * A message that asks for nothing specific, so the menu is the answer: a bare greeting, a request
 * for the menu, or one of the generic messages the website's WhatsApp buttons pre-fill.
 */
export function wantsMenu(text: string): boolean {
  if (isGenericWhatsAppOpener(text)) return true;
  const cleaned = text
    .toLowerCase()
    .replace(/[^a-zऀ-ॿ ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned || cleaned.length > 24) return false;
  return /^(hi+|hello+|hey+|hii+|namaste|namaskar|start|menu|help|options|hi there|hello there|good (morning|afternoon|evening))$/.test(
    cleaned
  );
}

// ─── Asking the team to get back to the parent ───────────────────────────────

/**
 * What the parent is told once the team has been asked to follow up. The reference is theirs to
 * quote. Nothing here promises a time, because nobody has agreed one.
 */
export function followUpReply(
  kind: keyof typeof FOLLOW_UP_WHAT_WORDS,
  reference: string,
  alreadyRequested = false,
  /** What was asked for, in English ("that you are looking for an academy"). Used only in English. */
  what?: string
): string {
  const asked = currentLanguage() === "en" && what ? what : pick(FOLLOW_UP_WHAT_WORDS[kind]);
  const lines = alreadyRequested
    ? [t("alreadyWithTeam"), `${t("yourReference")} ${reference}`]
    : [`${t("noted")} ${asked}.`, t("teamWillReply"), `${t("yourReference")} ${reference}`];
  // Experts can be booked on the site straight away, so that way stays open while the team follows up.
  if (kind === "expert") {
    lines.push("", t("expertLinkIntro"), "https://powermysport.com/experts");
  }
  return lines.join("\n");
}

// ─── Link button ─────────────────────────────────────────────────────────────

const SITE_URL = /https:\/\/(?:www\.)?powermysport\.com[^\s)]*/gi;
const MAX_LINK_BODY = 1000;

/**
 * Turns a reply that points at exactly one PowerMySport page into a message with a tappable button
 * instead of a long bare URL. Returns null when the reply has no such link, has several (a button
 * can carry one), or is too long for an interactive body, and the reply is then sent as plain text.
 */
export function splitLinkButton(
  reply: string
): { body: string; url: string; label: string } | null {
  const urls = [...new Set((reply.match(SITE_URL) ?? []).map((u) => u.replace(/[.,;:!?]+$/, "")))];
  if (urls.length !== 1) return null;
  const url = urls[0]!;

  const body = reply
    .replace(SITE_URL, "")
    .split("\n")
    .map((line) => line.replace(/[ \t]+$/, ""))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (!body || body.length > MAX_LINK_BODY) return null;

  const label = pick(
    LINK_LABEL_WORDS.find(([pattern]) => pattern.test(url))?.[1] ?? LINK_LABEL_DEFAULT
  );
  return { body, url, label };
}
