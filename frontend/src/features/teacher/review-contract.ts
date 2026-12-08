import type { AssessmentPlacement, AssessmentTopic, LearnerGrade, ResponseTier } from "@/lib/domain";
import { canonicalReasoningLabels, type EvaluationMode, type ReasoningLabel } from "../demo/evaluation";

export const teacherReasoningLabels = canonicalReasoningLabels;
export const reasoningLabels = [...canonicalReasoningLabels, "Sound", "Partial", "Flawed"] as const;
export { evaluationModeLabels } from "../demo/evaluation";
export type { EvaluationMode, OriginalEvaluation, ReasoningLabel } from "../demo/evaluation";
export type TeacherReasoningLabel = (typeof teacherReasoningLabels)[number];

export const reviewStatuses = ["Pending review", "Reviewed", "No flag"] as const;
export type ReviewStatus = (typeof reviewStatuses)[number];
export type ReviewFilters = { sessionId?: string; topic?: AssessmentTopic; grade?: LearnerGrade; mode?: EvaluationMode; status?: ReviewStatus };

export const misconceptionVerdictLabels = {
  confirmed: "Confirmed", rejected: "Rejected", uncertain: "Uncertain", "no-proposal": "No proposal",
} as const;
export type MisconceptionVerdict = keyof typeof misconceptionVerdictLabels;

export type ReviewAction = "confirm" | "correct" | "later";
export type TeacherReview = {
  revision: number;
  action: ReviewAction;
  reasoningLabel: ReasoningLabel | null;
  misconceptionVerdict: MisconceptionVerdict;
  note: string;
  reviewer: string;
  savedAt: string;
  reviewedResponseTier?: ResponseTier;
  reviewedTopicPlacement?: AssessmentPlacement;
};

export type InstructionSuggestion = {
  basis: "Confirmed misconception" | "Arithmetic-only error" | "Weak reasoning" | "Insufficient evidence";
  text: string;
};
export type RecommendationDecision = {
  reviewRevision: number;
  action: "approve" | "edit";
  originalSuggestion: InstructionSuggestion;
  text: string;
  reviewer: string;
  savedAt: string;
};

export type ReviewSnapshot = {
  revision: number;
  status: ReviewStatus;
  review: TeacherReview | null;
  suggestion: InstructionSuggestion | null;
  recommendation: RecommendationDecision | null;
};

type SaveMetadata = { mutationId: string; revision: number; reviewer: string };
export type ReviewMutation = SaveMetadata & {
  kind: "review";
  action: ReviewAction;
  reasoningLabel: TeacherReasoningLabel | "";
  misconceptionVerdict: MisconceptionVerdict;
  note: string;
};
export type RecommendationMutation = SaveMetadata & {
  kind: "recommendation";
  action: "approve" | "edit";
  text: string;
};
export type ReviewSave = ReviewMutation | RecommendationMutation;
export type ReviewField = "reviewer" | "note" | "label" | "verdict" | "recommendation";

export type ReviewSaveResult =
  | { status: "saved" | "duplicate" | "stale"; snapshot: ReviewSnapshot }
  | { status: "invalid"; message: string; field?: ReviewField }
  | { status: "unavailable"; message: string };
