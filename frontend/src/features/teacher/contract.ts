import type { AssessmentPlacement, AssessmentTopic, ItemDifficultyTier, LearnerGrade } from "@/lib/domain";
import type { EvaluationMode, OriginalEvaluation, PlacementPoint, SessionEndReason, SessionStatus } from "../demo/evaluation";
import type { ReviewFilters, ReviewSave, ReviewSaveResult, ReviewSnapshot, ReviewStatus, TeacherReview } from "./review-contract";
import type { ReportFilters, ResearchReport } from "./report-contract";
import type { CustomTestReference } from "../demo/custom-test-contract";

export type TeacherRole = "teacher" | "administrator";
export type { SessionStatus } from "../demo/evaluation";

export type LearnerRecord = {
  id: string;
  participantCode: string;
  learnerGrade: LearnerGrade;
};

export type LearnerFilters = {
  code?: string;
  grade?: LearnerGrade;
  topic?: AssessmentTopic;
};

export type ItemEvidence = {
  id: string;
  itemId?: string;
  position: number;
  prompt: string;
  itemDifficulty: ItemDifficultyTier;
  answer: string;
  explanation: string;
  original: OriginalEvaluation;
};

export type TeacherItem = ItemEvidence & { review: ReviewStatus; reviewReasons: readonly string[]; teacherReview: TeacherReview | null };

export type SessionRecord = {
  id: string;
  learnerId: string;
  topic: AssessmentTopic;
  learnerGrade: LearnerGrade;
  endedAt: string;
  status: SessionStatus;
  endReason: SessionEndReason | null;
  customTest?: CustomTestReference;
  evaluationMode: EvaluationMode;
  initialPlacement: AssessmentPlacement;
  placementHistory: readonly PlacementPoint[];
  items: readonly ItemEvidence[];
};

export type TeacherSession = Omit<SessionRecord, "items"> & { participantCode: string; items: readonly TeacherItem[] };

export type LearnerSummary = LearnerRecord & {
  assessedTopics: readonly AssessmentTopic[];
  sessionCount: number;
};


export type ReviewEntry = { session: TeacherSession; item: TeacherItem; position: number };
export type ItemReviewDetail = ReviewEntry & { snapshot: ReviewSnapshot };

export interface TeacherService {
  getDashboard(): Promise<{
    completedSessions: number;
    pendingResponses: number;
    learnersAssessed: number;
    recentSessions: readonly TeacherSession[];
  }>;
  listLearners(filters: LearnerFilters): Promise<readonly LearnerSummary[]>;
  getLearner(id: string): Promise<{ learner: LearnerRecord; sessions: readonly TeacherSession[] } | null>;
  getSession(id: string): Promise<TeacherSession | null>;
  listReviews(filters: ReviewFilters): Promise<readonly ReviewEntry[]>;
  getItemReview(sessionId: string, evidenceId: string): Promise<ItemReviewDetail | null>;
  saveItemReview(sessionId: string, evidenceId: string, input: ReviewSave): Promise<ReviewSaveResult>;
  getResearchReport(filters: ReportFilters): Promise<ResearchReport>;
}

/** Contract for a future POST /api/students adapter when registration is in scope. */
export interface TeacherLearnerRegistration {
  createLearner(input: Pick<LearnerRecord, "participantCode" | "learnerGrade">): Promise<LearnerRecord>;
}
