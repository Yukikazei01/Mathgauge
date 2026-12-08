import type { TeacherSession } from "./contract";
import { reasoningLabels } from "./review-contract";

const formatDate = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" });
const formatReviewTime = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });

export function sessionDate(value: string) {
  return formatDate.format(new Date(value));
}

export function reviewTime(value: string) {
  return `${formatReviewTime.format(new Date(value))} UTC`;
}

export function summarizeEvidence(session: TeacherSession) {
  const attempted = session.placementHistory.length - 1;
  const evaluated = session.items.filter((item) => item.original.answer.verdict !== "Unclear").length;
  const correct = session.items.filter((item) => item.original.answer.verdict === "Correct").length;
  const flagged = session.items.filter((item) => item.review !== "No flag");
  const pending = flagged.filter((item) => item.review === "Pending review").length;
  return {
    attempted,
    evaluated,
    correct,
    pending,
    accuracy: evaluated ? `${Math.round(correct / evaluated * 100)}% (${correct}/${evaluated})` : "Unavailable (0 graded)",
    finalPlacement: session.customTest ? "Fixed test" : session.placementHistory.at(-1)?.placement ?? session.initialPlacement,
    review: pending ? "Pending review" : flagged.length ? "Reviewed" : "No flags",
    reasoning: [...reasoningLabels, "Unavailable" as const].map((label) => ({
      label, count: session.items.filter((item) => (item.original.reasoning.label ?? "Unavailable") === label).length,
    })),
  } as const;
}
