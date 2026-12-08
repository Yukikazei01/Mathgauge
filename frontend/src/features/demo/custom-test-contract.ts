import type { AssessmentTopic, ItemDifficultyTier, ItemGrade } from "@/lib/domain";
import type { TeacherAssessmentItem } from "./evaluation";

export type CustomTestReference = Readonly<{ code: string; title: string }>;
export type FixedTest = CustomTestReference & Readonly<{
  topic: AssessmentTopic;
  items: readonly TeacherAssessmentItem[];
  expiresAt: number;
}>;

export type TestBankItem = Readonly<{
  id: string;
  prompt: string;
  topic: AssessmentTopic;
  itemGrade: ItemGrade;
  difficulty: ItemDifficultyTier;
}>;

export type CustomTestSummary = CustomTestReference & Readonly<{
  topic: AssessmentTopic;
  attemptLimit: number;
  items: readonly TestBankItem[];
}>;

export type CreateCustomTestInput = {
  title: string;
  topic: string;
  attemptLimit: string;
  itemIds: readonly string[];
};

export type CustomTestResult =
  | { status: "created"; test: CustomTestSummary }
  | { status: "invalid"; message: string };
