import { assessmentTopics, itemDifficultyLabels, type AssessmentTopic, type ItemDifficultyTier, type ItemGrade } from "@/lib/domain";
import type { AcceptedAnswerFormat } from "../demo/evaluation";

export const itemBankStatuses = ["Pending review", "Reviewed", "Revision needed"] as const;
export type ItemBankStatus = (typeof itemBankStatuses)[number];

export const itemChecks = [
  ["answerKey", "Answer-key correctness"],
  ["wording", "Wording"],
  ["grade", "Grade suitability"],
  ["curriculum", "Curriculum alignment"],
  ["tier", "Assigned difficulty tier"],
] as const;
export type ItemCheck = (typeof itemChecks)[number][0];
export const itemCheckValues = ["Not checked", "Pass", "Needs revision"] as const;
export type ItemCheckValue = (typeof itemCheckValues)[number];
export type ItemChecks = Record<ItemCheck, ItemCheckValue>;

export const uncheckedItem: ItemChecks = {
  answerKey: "Not checked", wording: "Not checked", grade: "Not checked", curriculum: "Not checked", tier: "Not checked",
};

export function itemChecksPassed(checks: ItemChecks) {
  return itemChecks.every(([key]) => checks[key] === "Pass");
}

export type ItemBankReview = {
  status: ItemBankStatus;
  checks: ItemChecks;
  note: string;
  revision: number;
  savedAt: string | null;
};

export type ItemBankSummary = {
  id: string;
  prompt: string;
  topic: AssessmentTopic;
  competency: string;
  itemGrade: ItemGrade;
  difficulty: ItemDifficultyTier;
  review: Pick<ItemBankReview, "status" | "checks" | "revision">;
};

export type ItemBankDetail = Omit<ItemBankSummary, "review"> & {
  answerKey: string;
  expectedReasoning: string;
  acceptedAnswerFormat: AcceptedAnswerFormat & { guidance: string };
  review: ItemBankReview;
};

export type ItemBankFilters = {
  topic?: AssessmentTopic;
  grade?: ItemGrade;
  difficulty?: ItemDifficultyTier;
  status?: ItemBankStatus;
};

export function readItemBankFilters(query: Record<string, string | string[] | undefined>): ItemBankFilters {
  return {
    topic: assessmentTopics.find((topic) => query.topic === topic),
    grade: query.grade === "4" ? 4 : query.grade === "5" ? 5 : query.grade === "6" ? 6 : undefined,
    difficulty: (Object.keys(itemDifficultyLabels) as ItemDifficultyTier[]).find((tier) => query.difficulty === tier),
    status: itemBankStatuses.find((status) => query.status === status),
  };
}

export function itemBankPath(filters: ItemBankFilters, itemId?: string) {
  const path = itemId ? `/teacher/item-bank/${encodeURIComponent(itemId)}` : "/teacher/item-bank";
  const query = new URLSearchParams();
  if (filters.topic) query.set("topic", filters.topic);
  if (filters.grade) query.set("grade", String(filters.grade));
  if (filters.difficulty) query.set("difficulty", filters.difficulty);
  if (filters.status) query.set("status", filters.status);
  return query.size ? `${path}?${query}` : path;
}

export type ItemBankReviewInput = {
  action: "checks" | "reviewed" | "revise";
  revision: number;
  checks: ItemChecks;
  note: string;
};
export type ItemBankSelection = { id: string; revision: number };
export type ItemBankSaveResult =
  | { status: "saved"; reviews: Record<string, ItemBankReview> }
  | { status: "invalid"; message: string; field?: ItemCheck | "note" | "action" }
  | { status: "stale"; message: string };

export interface ItemBankService {
  listItems(filters: ItemBankFilters): Promise<{ total: number; items: readonly ItemBankSummary[] }>;
  getItem(id: string): Promise<ItemBankDetail | null>;
  saveReview(id: string, input: ItemBankReviewInput): Promise<ItemBankSaveResult>;
  markCheckedReviewed(selection: readonly ItemBankSelection[]): Promise<ItemBankSaveResult>;
}
