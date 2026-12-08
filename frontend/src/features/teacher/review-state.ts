import "server-only";

import type { AssessmentTopic } from "@/lib/domain";
import type { ItemEvidence } from "./contract";
import { misconceptionProposal } from "../demo/evaluation";
import {
  misconceptionVerdictLabels,
  teacherReasoningLabels,
  type InstructionSuggestion,
  type OriginalEvaluation,
  type RecommendationDecision,
  type ReviewSave,
  type ReviewSaveResult,
  type ReviewSnapshot,
  type TeacherReview,
} from "./review-contract";

type ReviewRecord = {
  revision: number;
  reviews: TeacherReview[];
  recommendations: RecommendationDecision[];
  mutations: Map<string, string>;
};

export type ReviewStore = Map<string, ReviewRecord>;

export function teacherReviewHistory(store: ReviewStore, key: string, seed?: TeacherReview): readonly TeacherReview[] {
  return store.get(key)?.reviews ?? (seed ? [seed] : []);
}

export function originalReviewReasons(original: OriginalEvaluation) {
  const reasons = new Set(original.reviewReasons);
  if (original.reasoning.model.state === "scripted" && original.reasoning.model.confidence < 0.60) {
    reasons.add("Low classifier confidence (below 0.60)");
  }
  if (original.reasoning.source === "heuristic") reasons.add("Heuristic evaluation");
  if (original.answer.verdict === "Unclear") reasons.add("Unresolved answer evidence");
  if (original.reasoning.source === "rule") reasons.add("Explanation missing");
  if (original.misconception.state === "uncertain") reasons.add("Uncertain misconception match");
  if (original.misconception.state === "proposed") reasons.add("Proposed misconception needs confirmation");
  return [...reasons];
}

function instructionalFocus(topic: AssessmentTopic, item: ItemEvidence, review: TeacherReview | null): InstructionSuggestion | null {
  if (!review || review.action === "later") return null;
  const { original } = item;
  if (review.misconceptionVerdict === "confirmed" && misconceptionProposal(original.misconception)?.code === "fraction-denominator-addition") {
    return {
      basis: "Confirmed misconception",
      text: "Use fraction strips to rename both addends in the same unit. Have the learner explain why the denominator stays the same when adding those parts.",
    };
  }
  if (original.answer.verdict === "Unclear" || !item.explanation.trim() || review.misconceptionVerdict === "uncertain") {
    return {
      basis: "Insufficient evidence",
      text: `Collect one additional ${topic.toLowerCase()} response. Ask the learner to explain each step before choosing targeted practice.`,
    };
  }

  const correctReasoning = review.reasoningLabel === "Correct" || review.reasoningLabel === "Sound";
  if (original.answer.verdict === "Incorrect" && correctReasoning) {
    return {
      basis: "Arithmetic-only error",
      text: topic === "Fractions"
        ? "Keep the learner’s fraction method. Ask them to check the numerator calculation and compare their final written answer with their explanation."
        : `Keep the learner’s ${topic.toLowerCase()} method and practice checking the final calculation against the written steps.`,
    };
  }
  if (review.reasoningLabel && !correctReasoning) {
    return {
      basis: "Weak reasoning",
      text: topic === "Fractions"
        ? "Ask the learner to name the fraction units and justify why their operation works. Use a diagram and one parallel problem."
        : `Ask the learner to explain why each step in a ${topic.toLowerCase()} problem works. Use one worked example and a parallel problem.`,
    };
  }
  return null;
}

function snapshot(entry: ItemEvidence, topic: AssessmentTopic, record: ReviewRecord | undefined, seed?: TeacherReview): ReviewSnapshot {
  const review = record?.reviews.at(-1) ?? seed ?? null;
  const reasons = originalReviewReasons(entry.original);
  const status = review ? review.action === "later" ? "Pending review" : "Reviewed" : reasons.length ? "Pending review" : "No flag";
  return {
    revision: record?.revision ?? seed?.revision ?? 0,
    status,
    review,
    suggestion: instructionalFocus(topic, entry, review),
    recommendation: record?.recommendations.findLast((decision) => decision.reviewRevision === review?.revision) ?? null,
  };
}

export function getReviewSnapshot(store: ReviewStore, key: string, item: ItemEvidence, topic: AssessmentTopic, seed?: TeacherReview) {
  return snapshot(item, topic, store.get(key), seed);
}

export function saveReview(
  store: ReviewStore,
  key: string,
  item: ItemEvidence,
  topic: AssessmentTopic,
  seed: TeacherReview | undefined,
  input: ReviewSave,
): ReviewSaveResult {
  const record = store.get(key);
  const current = snapshot(item, topic, record, seed);
  if (!input || typeof input !== "object" || typeof input.mutationId !== "string" ||
      !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(input.mutationId) ||
      !Number.isSafeInteger(input.revision) || typeof input.reviewer !== "string") {
    return { status: "invalid", message: "The save request is incomplete." };
  }
  const reviewer = input.reviewer.trim().toUpperCase();
  const fingerprint = JSON.stringify(input);
  const previousMutation = record?.mutations.get(input.mutationId);
  if (previousMutation !== undefined) {
    return { status: previousMutation === fingerprint ? "duplicate" : "stale", snapshot: current };
  }
  if (current.revision !== input.revision) return { status: "stale", snapshot: current };
  if (!/^[A-Z]{1,8}$/.test(reviewer)) return { status: "invalid", field: "reviewer", message: "Enter your reviewer initials using one to eight letters." };

  const next: ReviewRecord = record ?? { revision: current.revision, reviews: seed ? [seed] : [], recommendations: [], mutations: new Map() };
  const revision = current.revision + 1;
  const savedAt = new Date().toISOString();

  if (input.kind === "review") {
    const { action, reasoningLabel, misconceptionVerdict } = input;
    const hasProposal = Boolean(misconceptionProposal(item.original.misconception));
    const note = typeof input.note === "string" ? input.note.trim() : "";
    if (!note || note.length > 1200) return { status: "invalid", field: "note", message: "Enter a review note of up to 1,200 characters." };
    if (action !== "confirm" && action !== "correct" && action !== "later") {
      return { status: "invalid", message: "Choose a review action." };
    }
    if (action === "confirm" && !item.original.reasoning.label) {
      return { status: "invalid", message: "The original reasoning label is unavailable. Select a correction or review later." };
    }
    if (action === "correct" && !teacherReasoningLabels.some((label) => label === reasoningLabel)) {
      return { status: "invalid", field: "label", message: "Choose a corrected reasoning label." };
    }
    if (action !== "later" && (!Object.hasOwn(misconceptionVerdictLabels, misconceptionVerdict) ||
        hasProposal === (misconceptionVerdict === "no-proposal"))) {
      return { status: "invalid", field: "verdict", message: "Choose a misconception verdict that matches the available evidence." };
    }

    next.reviews.push({
      revision, action, reviewer, note, savedAt,
      reasoningLabel: action === "correct" ? reasoningLabel || null : action === "confirm" ? item.original.reasoning.label : null,
      misconceptionVerdict: action === "later" ? hasProposal ? "uncertain" : "no-proposal" : misconceptionVerdict,
    });
  } else if (input.kind === "recommendation") {
    if (!current.review || !current.suggestion) return { status: "invalid", message: "Save a completed review with an instructional suggestion first." };
    if (input.action !== "approve" && input.action !== "edit") return { status: "invalid", message: "Choose a recommendation action." };
    const text = input.action === "approve" ? current.suggestion.text : typeof input.text === "string" ? input.text.trim() : "";
    if (!text || text.length > 1200) return { status: "invalid", field: "recommendation", message: "Enter an instructional focus of up to 1,200 characters." };
    next.recommendations.push({
      reviewRevision: current.review.revision, originalSuggestion: current.suggestion,
      action: input.action, text, reviewer, savedAt,
    });
  } else {
    return { status: "invalid", message: "Choose a valid save action." };
  }

  next.revision = revision;
  next.mutations.set(input.mutationId, fingerprint);
  store.set(key, next);
  return { status: "saved", snapshot: snapshot(item, topic, next, seed) };
}
