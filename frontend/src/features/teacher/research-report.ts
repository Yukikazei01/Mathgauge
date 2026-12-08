import "server-only";

import type { TeacherItem, TeacherSession } from "./contract";
import type { EvaluationMode, TeacherReview } from "./review-contract";
import { misconceptionProposal } from "../demo/evaluation";
import type { EvidenceQuality, QualityCounts, ReportFilters, ResearchReport } from "./report-contract";

const sessionHeaders = ["participant_code", "learner_grade", "session_id", "topic", "session_ended_at_utc", "evaluation_mode", "assessment_format"];
const responseHeaders = [
  ...sessionHeaders, "response_id", "item_position", "item_difficulty", "learner_answer", "learner_explanation",
  "original_answer_correct", "original_answer_result", "original_answer_type", "original_reasoning_label", "original_reasoning_score_0_to_100",
  "original_classifier_confidence_0_to_1", "original_semantic_similarity", "original_response_tier", "original_placement",
  "original_misconception_code", "original_misconception_match", "model_version", "calibration_version", "model_evidence_quality",
  "review_status", "review_action", "reviewed_reasoning_label", "reviewed_misconception_verdict",
  "reviewed_response_tier", "reviewed_topic_placement", "reviewed_at_utc",
];
const reviewHeaders = [
  ...sessionHeaders, "response_id", "item_position", "review_revision", "review_action", "reviewed_at_utc",
  "original_answer_correct", "original_answer_result", "original_answer_type", "original_reasoning_label", "original_reasoning_score_0_to_100",
  "original_classifier_confidence_0_to_1", "original_semantic_similarity", "original_response_tier", "original_placement",
  "original_misconception_code", "original_misconception_match", "model_evidence_quality",
  "reviewed_reasoning_label", "reviewed_misconception_verdict", "reviewed_response_tier", "reviewed_topic_placement",
];

function modeLabel(mode: EvaluationMode) {
  return mode === "model" ? "scripted_model_evidence" : "heuristic";
}

function sessionCells(session: TeacherSession) {
  return [session.participantCode, session.learnerGrade, session.id, session.topic, session.endedAt, modeLabel(session.evaluationMode), session.customTest ? "fixed" : "adaptive"];
}

function evaluationCells(item: TeacherItem) {
  const original = item.original;
  const model = original.reasoning.model;
  return [
    original.answer.verdict === "Unclear" ? null : original.answer.verdict === "Correct", original.answer.verdict,
    original.answer.kind, original.reasoning.label, model.state === "scripted" ? model.score : null,
    model.state === "scripted" ? model.confidence : null, original.reasoning.expectedReasoningSimilarity,
    original.responseTier, original.placementAfter, misconceptionProposal(original.misconception)?.code, original.misconception.state,
  ];
}

function reviewCells(review: TeacherReview | null) {
  return [review?.reasoningLabel, review?.misconceptionVerdict, review?.reviewedResponseTier, review?.reviewedTopicPlacement];
}

function evidenceQuality(session: TeacherSession, item: TeacherItem): EvidenceQuality {
  if (session.evaluationMode === "heuristic") return "not_applicable";
  const { model, expectedReasoningSimilarity } = item.original.reasoning;
  if (model.state === "scripted") return expectedReasoningSimilarity === null ? "partial" : "complete";
  return expectedReasoningSimilarity === null ? "missing" : "partial";
}

function emptyQuality(): QualityCounts {
  return { complete: 0, partial: 0, missing: 0, not_applicable: 0 };
}

export function buildResearchReport(
  sessions: readonly TeacherSession[],
  filters: ReportFilters,
  getHistory: (sessionId: string, responseId: string) => readonly TeacherReview[],
): ResearchReport {
  const matched = sessions.filter((session) => {
    const date = session.endedAt.slice(0, 10);
    return (!filters.topic || session.topic === filters.topic) &&
      (!filters.mode || session.evaluationMode === filters.mode) &&
      (!filters.from || date >= filters.from) && (!filters.to || date <= filters.to);
  });

  const quality = emptyQuality();
  if (filters.table === "sessions") {
    const columns = [
      ...sessionHeaders, "session_status", "session_end_reason", "items_attempted", "items_graded", "items_correct", "original_initial_placement",
      "original_final_placement", "pending_response_reviews", "reviewed_responses", "model_evidence_complete",
      "model_evidence_partial", "model_evidence_missing", "model_evidence_not_applicable",
    ];
    const rows = matched.map((session) => {
      const sessionQuality = emptyQuality();
      for (const item of session.items) {
        const state = evidenceQuality(session, item);
        quality[state]++;
        sessionQuality[state]++;
      }
      return [
        ...sessionCells(session), session.status, session.endReason, session.placementHistory.length - 1,
        session.items.filter((item) => item.original.answer.verdict !== "Unclear").length,
        session.items.filter((item) => item.original.answer.verdict === "Correct").length, session.customTest ? null : session.initialPlacement,
        session.customTest ? null : session.placementHistory.at(-1)?.placement ?? session.initialPlacement,
        session.items.filter((item) => item.review === "Pending review").length,
        session.items.filter((item) => item.review === "Reviewed").length,
        sessionQuality.complete, sessionQuality.partial, sessionQuality.missing, sessionQuality.not_applicable,
      ];
    });
    return { columns, rows, quality };
  }

  const entries = matched.flatMap((session) => session.items.map((item) => ({
    session, item, position: item.position, modelEvidence: evidenceQuality(session, item),
  })));

  if (filters.table === "responses") {
    const rows = entries.map(({ session, item, position, modelEvidence }) => {
      quality[modelEvidence]++;
      const model = item.original.reasoning.model;
      return [
        ...sessionCells(session), item.id, position, item.itemDifficulty, item.answer, item.explanation, ...evaluationCells(item),
        model.state === "scripted" ? model.modelVersion : null, model.state === "scripted" ? model.calibrationVersion : null, modelEvidence, item.review,
        item.teacherReview?.action, ...reviewCells(item.teacherReview), item.teacherReview?.savedAt,
      ];
    });
    return { columns: responseHeaders, rows, quality };
  }

  const rows = entries.flatMap(({ session, item, position, modelEvidence }) => {
    const history = getHistory(session.id, item.id);
    if (history.length) quality[modelEvidence]++;
    return history.map((review) => [
      ...sessionCells(session), item.id, position, review.revision, review.action, review.savedAt,
      ...evaluationCells(item), modelEvidence, ...reviewCells(review),
    ]);
  });
  return { columns: reviewHeaders, rows, quality };
}
