export type ReportTargetType = "MESSAGE" | "GROUP" | "POST" | "ANSWER" | "EXPERIENCE";

/** A report's target as the person who filed it would name it. "Post" was shown
 *  for a question and "Answer" had no entry at all. */
export const REPORT_TARGET_LABELS: Record<ReportTargetType, string> = {
  MESSAGE: "Message",
  GROUP: "Group",
  POST: "Question",
  ANSWER: "Answer",
  EXPERIENCE: "Experience",
};

export const formatReportDate = (value: string): string => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" });
};
