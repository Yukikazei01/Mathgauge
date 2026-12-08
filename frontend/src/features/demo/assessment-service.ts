import { randomUUID } from "node:crypto";
import { assessmentPlacements, assessmentTopics, type AssessmentTopic, type ItemDifficultyTier } from "../../lib/domain";
import { ANSWER_LIMIT, DEMO_PARTICIPANT_CODE, EXPLANATION_LIMIT, QUESTION_CAP } from "../learner/contract";
import type {
  AssessmentCompletion, LearnerService, LearnerSubmission, OnboardingInput, OnboardingResult, SessionMetadata, SessionView,
  SubmissionResult,
} from "../learner/contract";
import type { ItemEvidence, SessionRecord } from "../teacher/contract";
import { assessmentItems, scenarioMode } from "./assessment-fixtures";
import type { FixedTest } from "./custom-test-contract";
import type { EvaluationMode, PlacementPoint, SubmissionId } from "./evaluation";
import { misconceptionCases, scriptedReasoning } from "./reasoning-fixtures";

const SESSION_LIFETIME = 2 * 60 * 60 * 1000;

type SubmissionOutcome = Readonly<{
  status: "accepted" | "unresolved";
  submission: Readonly<LearnerSubmission>;
  evidence: ItemEvidence;
}>;

type Session = {
  id: string;
  metadata: SessionMetadata;
  fixedTest?: FixedTest;
  mode: EvaluationMode;
  expiresAt: number;
  placementIndex: number;
  streak: number;
  outcomes: Map<SubmissionId, SubmissionOutcome>;
  usedItems: Set<string>;
  placementHistory: PlacementPoint[];
  completion: AssessmentCompletion | null;
};

export type DemoAssessmentService = LearnerService & {
  startFixed(input: OnboardingInput, test: FixedTest): OnboardingResult;
  publishedSessions(): readonly (SessionRecord & { participantCode: string })[];
};

function selectItem(session: Session) {
  if (session.fixedTest) return session.fixedTest.items[session.usedItems.size];
  const tier = assessmentPlacements[session.placementIndex].toLowerCase() as ItemDifficultyTier;
  return assessmentItems[session.metadata.topic].find((item) => item.difficulty === tier && !session.usedItems.has(item.id));
}

function view(session: Session): SessionView {
  const item = session.completion ? undefined : selectItem(session);
  if (!item) return { status: "complete", id: session.id };
  return {
    status: "active", id: session.id, topic: session.metadata.topic,
    placement: assessmentPlacements[session.placementIndex], position: session.usedItems.size + 1,
    item: { id: item.id, itemGrade: item.itemGrade, prompt: item.prompt, answerFormat: item.acceptedAnswerFormat.format },
    ...(session.fixedTest ? { fixedTest: { title: session.fixedTest.title, itemCount: session.fixedTest.items.length } } : {}),
  };
}

function applyResolvedResult(session: Session, success: boolean) {
  session.streak = success ? Math.max(session.streak, 0) + 1 : Math.min(session.streak, 0) - 1;
  if (Math.abs(session.streak) === 2) {
    session.placementIndex = Math.max(0, Math.min(assessmentPlacements.length - 1, session.placementIndex + Math.sign(session.streak)));
    session.streak = 0;
  }
}

function sameSubmission(first: LearnerSubmission, second: LearnerSubmission) {
  return first.itemId === second.itemId && first.answer === second.answer &&
    first.explanation === second.explanation && first.withoutExplanation === second.withoutExplanation;
}

// Normalize only cosmetic differences in the enumerated fixture strings.
function fixtureInput(value: string) {
  return value.trim().toLowerCase().replace(/\s+/gu, " ").replace(/\s*\/\s*/gu, "/");
}

const unresolved: SubmissionResult = {
  status: "rejected", field: "answer", message: "This sample could not be resolved. Try another answer format. Your question has not been counted.",
};

export function validateOnboarding(input: OnboardingInput, fixedTopic?: AssessmentTopic) {
  const errors: Partial<Record<keyof OnboardingInput, string>> = {};
  const participantCode = input.participantCode.trim().toUpperCase();
  if (fixedTopic) {
    if (!/^[A-Z0-9][A-Z0-9-]{0,31}$/.test(participantCode)) {
      errors.participantCode = "Enter a participant code using up to 32 letters, numbers, or hyphens.";
    }
  } else if (participantCode !== DEMO_PARTICIPANT_CODE) {
    errors.participantCode = participantCode ? "Enter the demo participant code shown below." : "Enter a participant code.";
  }
  const grade: SessionMetadata["learnerGrade"] | null = input.grade === "5" ? 5 : input.grade === "6" ? 6 : null;
  const topic = fixedTopic ?? assessmentTopics.find((entry) => entry === input.topic);
  if (!grade) errors.grade = "Select Grade 5 or Grade 6.";
  if (!topic) errors.topic = "Select a topic.";
  if (!input.facilitatorConfirmed) errors.facilitatorConfirmed = "Confirm that consent and assent were recorded.";
  return Object.keys(errors).length || !grade || !topic
    ? { status: "invalid" as const, errors }
    : { status: "valid" as const, participantCode, grade, topic };
}

export function createDemoAssessmentService(now = Date.now, makeId: () => string = randomUUID): DemoAssessmentService {
  const sessions = new Map<string, Session>();
  const timestamp = () => new Date(now()).toISOString();
  const find = (id: string) => {
    const session = sessions.get(id);
    if (session && session.expiresAt > now()) return session;
    return undefined;
  };

  function start(input: OnboardingInput, fixedTest?: FixedTest): OnboardingResult {
    const checked = validateOnboarding(input, fixedTest?.topic);
    if (checked.status === "invalid") return checked;
    const { participantCode, grade, topic } = checked;

    const startedAt = now();
    for (const [id, session] of sessions) {
      if (session.expiresAt <= startedAt) sessions.delete(id);
    }
    const id = makeId();
    sessions.set(id, {
      id,
      fixedTest,
      metadata: {
        participantCode, learnerGrade: grade, topic,
        facilitator: { consentAndAssentRecorded: true, confirmedAt: new Date(startedAt).toISOString() },
      },
      mode: scenarioMode(topic), expiresAt: Math.min(startedAt + SESSION_LIFETIME, fixedTest?.expiresAt ?? Infinity), placementIndex: 0, streak: 0,
      outcomes: new Map(), usedItems: new Set(), placementHistory: [{ position: 0, placement: "Beginning" }], completion: null,
    });
    return { status: "started", sessionId: id };
  }

  return {
    start(input) {
      return start(input);
    },
    startFixed(input, test) {
      return start(input, test);
    },

    getSession(id) {
      const session = find(id);
      return session ? view(session) : { status: "unavailable" };
    },

    submit(id, submission) {
      const session = find(id);
      if (!session) return { status: "current", session: { status: "unavailable" } };
      const receipt = session.outcomes.get(submission.submissionId);
      if (receipt) {
        if (!sameSubmission(receipt.submission, submission)) return { status: "current", session: view(session) };
        return receipt.status === "unresolved" ? unresolved : { status: "saved", session: view(session) };
      }

      const item = !session.completion && selectItem(session);
      if (!item || item.id !== submission.itemId) return { status: "current", session: view(session) };

      const normalized = fixtureInput(submission.answer);
      const answer = submission.answer.length <= ANSWER_LIMIT &&
        item.outcomes.find((outcome) => outcome.inputs.some((input) => fixtureInput(input) === normalized));
      if (!answer) {
        return {
          status: "rejected", field: "answer", message: normalized
            ? "This answer is outside the sample inputs for this item. Check the answer format or use the demo walkthrough."
            : "Enter an answer.",
        };
      }

      const hasExplanation = Boolean(submission.explanation.trim());
      if (submission.explanation.length > EXPLANATION_LIMIT) {
        return { status: "rejected", field: "explanation", message: "Keep your explanation to 1,000 characters or fewer." };
      }
      if (!hasExplanation && !submission.withoutExplanation) {
        return { status: "rejected", field: "explanation", message: "Add an explanation or confirm that you want to submit without one." };
      }

      const position = session.usedItems.size + 1;
      const resolved = answer.verdict !== "Unclear";
      const correctAnswer = answer.verdict === "Correct";
      const reasoning = answer.verdict === "Unclear" && hasExplanation
        ? { label: null, source: session.mode === "heuristic" ? "heuristic" as const : "scripted" as const,
          model: { state: "unavailable" as const, reason: session.mode === "heuristic" ? "heuristic" as const : "not-recorded" as const },
          expectedReasoningSimilarity: null }
        : scriptedReasoning(session.mode, answer.reasoningCase ?? (correctAnswer ? "score-80" : "score-15"), hasExplanation);
      const correctReasoning = reasoning.label === "Correct";
      const fullSuccess = correctAnswer && correctReasoning;
      if (resolved) {
        if (!session.fixedTest) applyResolvedResult(session, fullSuccess);
        session.usedItems.add(item.id);
        session.placementHistory.push({ position, placement: assessmentPlacements[session.placementIndex] });
      }

      session.outcomes.set(submission.submissionId, {
        status: resolved ? "accepted" : "unresolved",
        submission: { ...submission },
        evidence: {
          id: submission.submissionId, position, itemId: item.id, prompt: item.prompt, itemDifficulty: item.difficulty,
          answer: submission.answer, explanation: submission.explanation,
          original: {
            answer: { kind: item.acceptedAnswerFormat.format === "shape-name" ? "reviewed-text" : "numeric", verdict: answer.verdict },
            reasoning, expectedAnswer: item.answerKey, expectedReasoning: item.expectedReasoning,
            acceptedAnswerFormat: item.acceptedAnswerFormat,
            misconception: correctReasoning ? { state: "not-eligible" }
              : answer.misconception && hasExplanation ? misconceptionCases[answer.misconception] : { state: "unavailable" },
            responseTier: !resolved ? null : fullSuccess ? "proficient-response"
              : correctAnswer || correctReasoning ? "developing-response" : "beginning-response",
            placementAfter: session.fixedTest ? null : assessmentPlacements[session.placementIndex],
            reviewReasons: session.mode === "heuristic" ? ["Heuristic evaluation"] : undefined,
          },
        },
      });
      if (!resolved) return unresolved;

      if (session.fixedTest && !selectItem(session)) session.completion = { reason: "test-complete", endedAt: timestamp() };
      else if (session.usedItems.size >= QUESTION_CAP) session.completion = { reason: "item-cap", endedAt: timestamp() };
      else if (!selectItem(session)) session.completion = { reason: "tier-exhausted", endedAt: timestamp() };
      return { status: "saved", session: view(session) };
    },

    end(id) {
      const session = find(id);
      if (!session) return { status: "unavailable" };
      session.completion ??= { reason: "early-exit", endedAt: timestamp() };
      return view(session);
    },

    publishedSessions() {
      return [...sessions.values()].flatMap((session) => {
        if (!session.completion || session.expiresAt <= now()) return [];
        return [{
          id: session.id, learnerId: session.metadata.participantCode.toLowerCase(), participantCode: session.metadata.participantCode,
          ...(session.fixedTest ? { customTest: { title: session.fixedTest.title, code: session.fixedTest.code } } : {}),
          topic: session.metadata.topic, learnerGrade: session.metadata.learnerGrade,
          status: session.completion.reason === "early-exit" ? "Early-ended" : "Completed",
          endedAt: session.completion.endedAt, endReason: session.completion.reason, evaluationMode: session.mode,
          initialPlacement: "Beginning", placementHistory: [...session.placementHistory],
          items: [...session.outcomes.values()].map((outcome) => outcome.evidence),
        }];
      });
    },
  };
}
