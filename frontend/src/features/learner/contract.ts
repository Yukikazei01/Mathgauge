import type { AssessmentPlacement, AssessmentTopic, ItemGrade, LearnerGrade } from "@/lib/domain";
import type { AnswerFormat, SessionEndReason, SubmissionId } from "@/features/demo/evaluation";

export { assessmentTopics } from "@/lib/domain";
export type { AssessmentPlacement, AssessmentTopic } from "@/lib/domain";
export type { AnswerFormat } from "@/features/demo/evaluation";

export const DEMO_PARTICIPANT_CODE = "MG-DEMO";
export const QUESTION_CAP = 10;
export const ANSWER_LIMIT = 128;
export const EXPLANATION_LIMIT = 1000;

export type LearnerItem = {
  id: string;
  itemGrade: ItemGrade;
  prompt: string;
  answerFormat: AnswerFormat;
};

export type SessionView =
  | { status: "active"; id: string; topic: AssessmentTopic; placement: AssessmentPlacement; position: number; item: LearnerItem; fixedTest?: { title: string; itemCount: number } }
  | { status: "complete"; id: string }
  | { status: "unavailable" };

export type OnboardingInput = {
  participantCode: string;
  testCode?: string;
  grade: string;
  topic: string;
  facilitatorConfirmed: boolean;
};

export type OnboardingResult =
  | { status: "started"; sessionId: string }
  | { status: "invalid"; errors: Partial<Record<keyof OnboardingInput, string>> };

export type FacilitatorConfirmation = Readonly<{ consentAndAssentRecorded: true; confirmedAt: string }>;
export type SessionMetadata = {
  participantCode: string;
  learnerGrade: LearnerGrade;
  topic: AssessmentTopic;
  facilitator: FacilitatorConfirmation;
};

export type LearnerSubmission = {
  submissionId: SubmissionId;
  itemId: string;
  answer: string;
  explanation: string;
  withoutExplanation: boolean;
};

export type SubmissionResult =
  | { status: "saved" | "current"; session: SessionView }
  | { status: "rejected"; field: "answer" | "explanation"; message: string };

export type AssessmentCompletion = Readonly<{ reason: SessionEndReason; endedAt: string }>;

export interface LearnerService {
  start(input: OnboardingInput): OnboardingResult;
  getSession(sessionId: string): SessionView;
  submit(sessionId: string, submission: LearnerSubmission): SubmissionResult;
  end(sessionId: string): SessionView;
}
