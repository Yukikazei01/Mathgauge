import type { LearnerSubmission } from "./contract";

export type Draft = Pick<LearnerSubmission, "answer" | "explanation">;
type StoredDraft = Draft & { itemId: string; attempt: LearnerSubmission | null };

const storageKey = (sessionId: string) => `mathgauge:demo:draft:${sessionId}`;

export function readDraft(sessionId: string, itemId: string): StoredDraft | null {
  try {
    const raw = sessionStorage.getItem(storageKey(sessionId));
    if (!raw) return null;
    const draft = JSON.parse(raw) as Partial<StoredDraft> | null;
    if (draft?.itemId !== itemId || typeof draft.answer !== "string" || typeof draft.explanation !== "string") {
      clearDraft(sessionId);
      return null;
    }
    const { attempt } = draft;
    const pending = attempt?.itemId === itemId && typeof attempt.submissionId === "string" &&
      attempt.answer === draft.answer && attempt.explanation === draft.explanation &&
      typeof attempt.withoutExplanation === "boolean" ? attempt : null;
    return { itemId, answer: draft.answer, explanation: draft.explanation, attempt: pending };
  } catch {
    return null;
  }
}

export function saveDraft(sessionId: string, draft: StoredDraft) {
  try {
    sessionStorage.setItem(storageKey(sessionId), JSON.stringify(draft));
  } catch {
    // The active form and retry continue to work if browser storage is unavailable.
  }
}

export function clearDraft(sessionId: string) {
  try {
    sessionStorage.removeItem(storageKey(sessionId));
  } catch {
    // There is no persisted draft to clear when storage is unavailable.
  }
}
