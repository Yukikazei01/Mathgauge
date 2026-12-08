import "server-only";

import type { AssessmentPlacement, ResponseTier } from "@/lib/domain";
import type { ItemEvidence, LearnerRecord, SessionRecord } from "./contract";
import type { TeacherReview } from "./review-contract";
import type { OriginalEvaluation, PlacementPoint, ReasoningEvidence, ReasoningLabel } from "../demo/evaluation";
import { misconceptionCases, scriptedReasoning, type ReasoningCaseId } from "../demo/reasoning-fixtures";

type SeedOriginal = {
  answerCorrect: boolean | null;
  reasoningLabel: ReasoningLabel | null;
  reasoningSource?: "rule";
  responseTier: ResponseTier;
  placementAfter: AssessmentPlacement;
  expectedAnswer?: string;
  expectedReasoning?: string;
  reviewReasons?: readonly string[];
  reasoningCase?: ReasoningCaseId;
  misconceptionCase?: keyof typeof misconceptionCases;
};
type SeedItem = Omit<ItemEvidence, "original" | "position"> & { original: SeedOriginal };
type SeedSession = Omit<SessionRecord, "items" | "endReason" | "placementHistory"> & { items: readonly SeedItem[] };

export const learners: readonly LearnerRecord[] = [
  { id: "mg-105", participantCode: "MG-105", learnerGrade: 5 },
  { id: "mg-206", participantCode: "MG-206", learnerGrade: 6 },
  { id: "mg-309", participantCode: "MG-309", learnerGrade: 5 },
];

export const seededReviews: Readonly<Partial<Record<string, TeacherReview>>> = {
  "f09-2": {
    revision: 1, action: "confirm", reasoningLabel: "Misunderstanding", misconceptionVerdict: "no-proposal",
    note: "The numeric answer is correct. Ask the learner to explain the method before assigning follow-up practice.",
    reviewer: "JL", savedAt: "2026-04-10T09:00:00Z",
    reviewedResponseTier: "developing-response", reviewedTopicPlacement: "Beginning",
  },
};

const expectedFractionAddition = {
  expectedAnswer: "3/4",
  expectedReasoning: "Rewrite one half as two quarters, then add one quarter.",
};

const seeds: readonly SeedSession[] = [
  {
    id: "fractions-apr09", learnerId: "mg-105", topic: "Fractions", learnerGrade: 5,
    endedAt: "2026-04-09T09:00:00Z", status: "Completed", evaluationMode: "model", initialPlacement: "Beginning",
    items: [
      {
        id: "f09-1", prompt: "What is 1/2 + 1/4?", itemDifficulty: "beginning", answer: "2/6",
        explanation: "I added the top numbers and then the bottom numbers.",
        original: {
          ...expectedFractionAddition, answerCorrect: false, reasoningLabel: "Flawed",
          responseTier: "beginning-response", placementAfter: "Beginning", reasoningCase: "score-15", misconceptionCase: "proposed",
          reviewReasons: ["Proposed misconception needs confirmation"],
        },
      },
      {
        id: "f09-2", prompt: "What is 5/8 − 1/8?", itemDifficulty: "beginning", answer: "4/8", explanation: "",
        original: {
          expectedAnswer: "1/2", expectedReasoning: "Subtract one eighth from five eighths; simplify four eighths to one half.",
          answerCorrect: true, reasoningLabel: "Misunderstanding", reasoningSource: "rule",
          responseTier: "developing-response", placementAfter: "Beginning", reviewReasons: ["Explanation missing"],
        },
      },
    ],
  },
  {
    id: "fractions-apr16", learnerId: "mg-105", topic: "Fractions", learnerGrade: 5,
    endedAt: "2026-04-16T09:00:00Z", status: "Completed", evaluationMode: "model", initialPlacement: "Beginning",
    items: [
      {
        id: "f16-1", prompt: "What is 1/2 + 1/4?", itemDifficulty: "beginning", answer: "3/4",
        explanation: "One half is two quarters, then I added another quarter.",
        original: { ...expectedFractionAddition, answerCorrect: true, reasoningLabel: "Sound", responseTier: "proficient-response", placementAfter: "Beginning" },
      },
      {
        id: "f16-2", prompt: "What is 5/8 − 1/8?", itemDifficulty: "beginning", answer: "1/2",
        explanation: "Subtract one eighth from five eighths. Four eighths is one half.",
        original: { expectedAnswer: "1/2", expectedReasoning: "Subtract the numerators over the shared denominator and simplify.", answerCorrect: true, reasoningLabel: "Sound", responseTier: "proficient-response", placementAfter: "Developing" },
      },
      {
        id: "f16-3", prompt: "What is 1 1/2 + 2 1/4?", itemDifficulty: "developing", answer: "3 3/4",
        explanation: "I added the whole numbers and added the fractions.",
        original: { expectedAnswer: "3 3/4", expectedReasoning: "Add the whole numbers and rewrite one half as two quarters before adding the fractions.", answerCorrect: true, reasoningLabel: "Partial", responseTier: "developing-response", placementAfter: "Developing", reasoningCase: "score-60" },
      },
      {
        id: "f16-4", prompt: "What is 2/3 × 3/5?", itemDifficulty: "developing", answer: "2/5",
        explanation: "I canceled the threes before multiplying.",
        original: { expectedAnswer: "2/5", expectedReasoning: "Multiply the fractions and cancel the shared factor of three.", answerCorrect: true, reasoningLabel: "Sound", responseTier: "proficient-response", placementAfter: "Proficient" },
      },
      {
        id: "f16-5", prompt: "What is 3/4 ÷ 1/8?", itemDifficulty: "proficient", answer: "6",
        explanation: "Three quarters is six eighths, so there are six pieces of size one eighth.",
        original: { expectedAnswer: "6", expectedReasoning: "Express three quarters as six eighths and count the six pieces.", answerCorrect: true, reasoningLabel: "Sound", responseTier: "proficient-response", placementAfter: "Proficient" },
      },
    ],
  },
  {
    id: "fractions-apr20", learnerId: "mg-105", topic: "Fractions", learnerGrade: 5,
    endedAt: "2026-04-20T09:00:00Z", status: "Early-ended", evaluationMode: "model", initialPlacement: "Beginning",
    items: [
      {
        id: "f20-1", prompt: "What is 1/2 + 1/4?", itemDifficulty: "beginning", answer: "1/6",
        explanation: "I used six as the new denominator.",
        original: {
          ...expectedFractionAddition, answerCorrect: false, reasoningLabel: "Flawed",
          responseTier: "beginning-response", placementAfter: "Beginning", reasoningCase: "score-39.99", misconceptionCase: "competing",
        },
      },
      {
        id: "f20-2", prompt: "What is 5/8 − 1/8?", itemDifficulty: "beginning", answer: "3/8",
        explanation: "The denominators match. Subtract five minus one to get four eighths.",
        original: {
          expectedAnswer: "1/2", expectedReasoning: "Keep the denominator and subtract one from five. Four eighths equals one half.",
          answerCorrect: false, reasoningLabel: "Correct", responseTier: "developing-response", placementAfter: "Beginning",
          reasoningCase: "score-60.01",
        },
      },
    ],
  },
  {
    id: "decimals-apr18", learnerId: "mg-206", topic: "Decimals", learnerGrade: 6,
    endedAt: "2026-04-18T09:00:00Z", status: "Completed", evaluationMode: "heuristic", initialPlacement: "Beginning",
    items: [
      {
        id: "d18-1", prompt: "What is 0.7 + 0.25?", itemDifficulty: "beginning", answer: "0.95",
        explanation: "I lined up the decimal points.",
        original: { expectedAnswer: "0.95", expectedReasoning: "Write 0.7 as 0.70 and add 25 hundredths.", answerCorrect: true, reasoningLabel: "Partial", responseTier: "proficient-response", placementAfter: "Beginning", reviewReasons: ["Heuristic evaluation"] },
      },
      {
        id: "d18-2", prompt: "What is 2.5 − 0.47?", itemDifficulty: "beginning", answer: "2.03",
        explanation: "=2.50 - 0.47\nI aligned the \"decimal points\" before subtracting.",
        original: { expectedAnswer: "2.03", expectedReasoning: "Align the decimal places and subtract 47 hundredths from 250 hundredths.", answerCorrect: true, reasoningLabel: "Sound", responseTier: "proficient-response", placementAfter: "Developing" },
      },
      {
        id: "d18-3", prompt: "What is 1.2 × 0.3?", itemDifficulty: "developing", answer: "36 hundredths",
        explanation: "Twelve times three is 36. There are two decimal places.",
        original: {
          expectedAnswer: "0.36", answerCorrect: null, reasoningLabel: null,
          responseTier: "developing-response", placementAfter: "Developing", reviewReasons: ["Heuristic evaluation", "Unresolved answer evidence"],
        },
      },
    ],
  },
  {
    id: "geometry-apr19", learnerId: "mg-206", topic: "Geometry", learnerGrade: 6,
    endedAt: "2026-04-19T09:00:00Z", status: "Early-ended", evaluationMode: "heuristic", initialPlacement: "Beginning",
    items: [],
  },
];

// Preserve historical placement as recorded. Only the canonical demo examples have model fixtures.
export const sessions: readonly SessionRecord[] = seeds.map((session) => {
  const placementHistory: PlacementPoint[] = [{ position: 0, placement: session.initialPlacement }];
  const items = session.items.map((item): ItemEvidence => {
    const seed = item.original;
    const position = placementHistory.length;
    const reasoning: ReasoningEvidence = seed.reasoningCase || seed.reasoningSource === "rule"
      ? scriptedReasoning(session.evaluationMode, seed.reasoningCase ?? "score-15", seed.reasoningSource !== "rule")
      : {
        label: seed.reasoningLabel, source: session.evaluationMode === "heuristic" ? "heuristic" : "historical",
        model: { state: "unavailable", reason: session.evaluationMode === "heuristic" ? "heuristic" : "not-recorded" },
        expectedReasoningSimilarity: null,
      };
    const original: OriginalEvaluation = {
      answer: { kind: "numeric", verdict: seed.answerCorrect === null ? "Unclear" : seed.answerCorrect ? "Correct" : "Incorrect" },
      reasoning,
      misconception: seed.misconceptionCase ? misconceptionCases[seed.misconceptionCase]
        : reasoning.label === "Correct" ? { state: "not-eligible" } : { state: "unavailable" },
      responseTier: seed.answerCorrect === null ? null : seed.responseTier,
      placementAfter: seed.placementAfter, expectedAnswer: seed.expectedAnswer,
      expectedReasoning: seed.expectedReasoning, reviewReasons: seed.reviewReasons,
    };
    if (seed.answerCorrect !== null) placementHistory.push({ position, placement: seed.placementAfter });
    return { ...item, position, original };
  });
  return { ...session, endReason: session.status === "Early-ended" ? "early-exit" : null, placementHistory, items };
});
