import type { AssessmentPlacement, ItemDifficultyTier, ItemGrade, ResponseTier } from "@/lib/domain";
import type { ReasoningCaseId } from "./reasoning-fixtures";

export type AnswerFormat = "number" | "measurement" | "shape-name";
export type AcceptedAnswerFormat =
  | { format: "number" | "measurement"; comparison: "exact" }
  | { format: "number" | "measurement"; comparison: "approximate"; tolerance: 0.01 }
  | { format: "shape-name"; comparison: "reviewed-text" };

export type AnswerVerdict = "Correct" | "Incorrect" | "Unclear";
export type AnswerResult = Readonly<{ kind: "numeric" | "reviewed-text"; verdict: AnswerVerdict }>;
export type SubmissionId = string;
export type SessionStatus = "Completed" | "Early-ended";
export type SessionEndReason = "item-cap" | "tier-exhausted" | "test-complete" | "early-exit";
export type PlacementPoint = Readonly<{ position: number; placement: AssessmentPlacement }>;

export const canonicalReasoningLabels = ["Misunderstanding", "Neither", "Correct"] as const;
export type CanonicalReasoningLabel = (typeof canonicalReasoningLabels)[number];
export type ReasoningLabel = CanonicalReasoningLabel | "Sound" | "Partial" | "Flawed";

export const evaluationModeLabels = { model: "Scripted model evidence", heuristic: "Heuristic (scripted)" } as const;
export type EvaluationMode = keyof typeof evaluationModeLabels;

export type ModelEvidence =
  | Readonly<{
    state: "scripted";
    score: number;
    confidence: number;
    calibratedProbabilities: Readonly<Record<CanonicalReasoningLabel, number>>;
    highestProbabilityClass: CanonicalReasoningLabel;
    evidenceId: string;
    modelVersion: string;
    calibrationVersion: string;
  }>
  | Readonly<{ state: "unavailable"; reason: "heuristic" | "rule-derived" | "not-recorded" }>;

export type ReasoningEvidence = Readonly<{
  label: ReasoningLabel | null;
  source: "scripted" | "heuristic" | "rule" | "historical";
  model: ModelEvidence;
  expectedReasoningSimilarity: number | null;
}>;

export type MisconceptionCandidate = Readonly<{ code: string; label: string; similarity: number }>;
export type MisconceptionEvidence =
  | Readonly<{ state: "not-eligible" | "unavailable" }>
  | Readonly<{ state: "no-proposal"; candidates: readonly MisconceptionCandidate[] }>
  | Readonly<{ state: "uncertain" | "proposed"; candidates: readonly [MisconceptionCandidate, ...MisconceptionCandidate[]] }>;

export function misconceptionProposal(evidence: MisconceptionEvidence) {
  return evidence.state === "uncertain" || evidence.state === "proposed" ? evidence.candidates[0] : null;
}

export type OriginalEvaluation = Readonly<{
  answer: AnswerResult;
  reasoning: ReasoningEvidence;
  misconception: MisconceptionEvidence;
  responseTier: ResponseTier | null;
  placementAfter: AssessmentPlacement | null;
  expectedAnswer?: string;
  expectedReasoning?: string;
  acceptedAnswerFormat?: AcceptedAnswerFormat;
  reviewReasons?: readonly string[];
}>;

export type ScriptedAnswer = Readonly<{
  inputs: readonly string[];
  verdict: AnswerVerdict;
  reasoningCase?: ReasoningCaseId;
  misconception?: "weak" | "competing" | "proposed";
}>;

export type TeacherAssessmentItem = Readonly<{
  id: string;
  itemGrade: ItemGrade;
  difficulty: ItemDifficultyTier;
  prompt: string;
  acceptedAnswerFormat: AcceptedAnswerFormat;
  answerKey: string;
  expectedReasoning?: string;
  outcomes: readonly ScriptedAnswer[];
}>;
