import type { CanonicalReasoningLabel, EvaluationMode, MisconceptionEvidence, ModelEvidence, ReasoningEvidence } from "./evaluation";

type Example = { label: CanonicalReasoningLabel; similarity: number; model: Extract<ModelEvidence, { state: "scripted" }> };

function example(
  id: string, label: CanonicalReasoningLabel, score: number, confidence: number,
  probabilities: readonly [number, number, number], highest: CanonicalReasoningLabel, similarity: number,
): Example {
  const [Misunderstanding, Neither, Correct] = probabilities;
  return {
    label, similarity,
    model: {
      state: "scripted", score, confidence,
      calibratedProbabilities: { Misunderstanding, Neither, Correct },
      highestProbabilityClass: highest, evidenceId: `synthetic-${id}`,
      modelVersion: "distilbert-demo-fixture", calibrationVersion: "synthetic-probabilities-v1",
    },
  };
}

// Fixed service outputs. The frontend does not calculate scores, assign labels, or calibrate probabilities.
export const reasoningCases = {
  "score-15": example("score-15", "Misunderstanding", 15, 0.75, [0.75, 0.20, 0.05], "Misunderstanding", 0.43),
  "score-39.99": example("score-39.99", "Misunderstanding", 39.99, 0.4002, [0.4002, 0.3998, 0.20], "Misunderstanding", 0.39),
  "score-40": example("score-40", "Neither", 40, 0.60, [0.60, 0, 0.40], "Misunderstanding", 0.57),
  "confidence-0.5999": example("confidence-0.5999", "Neither", 40, 0.5999, [0.5999, 0.0002, 0.3999], "Misunderstanding", 0.56),
  "score-60": example("score-60", "Neither", 60, 0.40, [0.20, 0.40, 0.40], "Neither", 0.69),
  "score-60.01": example("score-60.01", "Correct", 60.01, 0.4002, [0.20, 0.3998, 0.4002], "Correct", 0.89),
  "score-80": example("score-80", "Correct", 80, 0.70, [0.10, 0.20, 0.70], "Correct", 0.83),
  "score-92.5": example("score-92.5", "Correct", 92.5, 0.875, [0.025, 0.10, 0.875], "Correct", 0.94),
} as const satisfies Readonly<Record<string, Example>>;

export type ReasoningCaseId = keyof typeof reasoningCases;

export function scriptedReasoning(mode: EvaluationMode, key: ReasoningCaseId, hasExplanation: boolean): ReasoningEvidence {
  if (!hasExplanation) {
    return { label: "Misunderstanding", source: "rule", model: { state: "unavailable", reason: "rule-derived" }, expectedReasoningSimilarity: null };
  }
  const reason = reasoningCases[key];
  if (mode === "heuristic") {
    return { label: reason.label, source: "heuristic", model: { state: "unavailable", reason: "heuristic" }, expectedReasoningSimilarity: null };
  }
  return { label: reason.label, source: "scripted", model: reason.model, expectedReasoningSimilarity: reason.similarity };
}

const denominator = { code: "fraction-denominator-addition", label: "Adds denominators when adding fractions" };
const unitSize = { code: "fraction-unit-size", label: "Confuses fractional unit sizes" };

export const misconceptionCases: Readonly<Record<"weak" | "competing" | "proposed", MisconceptionEvidence>> = {
  weak: { state: "no-proposal", candidates: [{ ...denominator, similarity: 0.49 }] },
  competing: { state: "uncertain", candidates: [{ ...denominator, similarity: 0.68 }, { ...unitSize, similarity: 0.64 }] },
  proposed: { state: "proposed", candidates: [{ ...denominator, similarity: 0.81 }, { ...unitSize, similarity: 0.55 }] },
};
