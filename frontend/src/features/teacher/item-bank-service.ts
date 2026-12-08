import "server-only";

import { requireTeacherDemoAccess } from "./demo-access";
import {
  itemChecks, itemChecksPassed, itemCheckValues,
  type ItemBankReview, type ItemBankService, type ItemBankStatus,
} from "./item-bank-contract";
import { syntheticBank } from "./item-bank-fixtures";

const stale = { status: "stale", message: "An item changed since this view loaded. Reload the latest review before saving again." } as const;

export async function getItemBankService(path: string): Promise<ItemBankService> {
  const access = await requireTeacherDemoAccess(path);
  if (access.workspace === "unavailable") throw new Error("The sample item bank is unavailable.");
  const bank = access.workspace === "empty" ? [] : syntheticBank;

  function getItem(id: string) {
    const item = bank.find((entry) => entry.id === id);
    return item ? { ...item, review: access.itemBankReviews.get(id) ?? item.review } : null;
  }

  return {
    async listItems(filters) {
      const items = bank.flatMap((entry) => {
        const review = access.itemBankReviews.get(entry.id) ?? entry.review;
        if ((filters.topic && entry.topic !== filters.topic) ||
          (filters.grade && entry.itemGrade !== filters.grade) ||
          (filters.difficulty && entry.difficulty !== filters.difficulty) ||
          (filters.status && review.status !== filters.status)) return [];

        const { id, prompt, topic, competency, itemGrade, difficulty } = entry;
        return [{ id, prompt, topic, competency, itemGrade, difficulty, review: { status: review.status, checks: review.checks, revision: review.revision } }];
      });
      return { total: bank.length, items };
    },

    async getItem(id) {
      return getItem(id);
    },

    async saveReview(id, input) {
      const item = getItem(id);
      if (!item) return { status: "invalid", message: "This item is unavailable." };
      if (!input || !input.checks || typeof input.note !== "string" || input.note.length > 1200 ||
        !itemChecks.every(([key]) => itemCheckValues.some((value) => value === input.checks[key]))) {
        return { status: "invalid", message: "Check all five criteria and use a note of up to 1,200 characters." };
      }
      if (item.review.revision !== input.revision) return stale;

      let status: ItemBankStatus = "Pending review";
      if (input.action === "reviewed") {
        const incomplete = itemChecks.find(([key]) => input.checks[key] !== "Pass");
        if (incomplete) return { status: "invalid", field: incomplete[0], message: "All five criteria must pass before an item can be marked reviewed." };
        status = "Reviewed";
      } else if (input.action === "revise") {
        const hasRevision = itemChecks.some(([key]) => input.checks[key] === "Needs revision");
        if (!hasRevision || !input.note.trim()) {
          return { status: "invalid", field: hasRevision ? "note" : "answerKey", message: "Mark at least one criterion Needs revision and explain the change in the note." };
        }
        status = "Revision needed";
      } else if (input.action !== "checks") {
        return { status: "invalid", field: "action", message: "Choose how to save the item review." };
      }

      const review: ItemBankReview = {
        status, checks: { ...input.checks }, note: input.note.trim(),
        revision: item.review.revision + 1, savedAt: new Date().toISOString(),
      };
      access.itemBankReviews.set(id, review);
      return { status: "saved", reviews: { [id]: review } };
    },

    async markCheckedReviewed(selection) {
      if (!Array.isArray(selection) || !selection.length || selection.length > bank.length) {
        return { status: "invalid", message: "Select checked items before marking them reviewed." };
      }

      const updates = new Map<string, ItemBankReview>();
      const savedAt = new Date().toISOString();
      for (const entry of selection) {
        if (!entry || typeof entry.id !== "string" || updates.has(entry.id)) {
          return { status: "invalid", message: "The selected items are invalid." };
        }
        const item = getItem(entry.id);
        if (!item || item.review.revision !== entry.revision) return stale;
        if (!itemChecksPassed(item.review.checks) || item.review.status === "Reviewed") {
          return { status: "invalid", message: "Only items with five saved passing checks can be marked reviewed in bulk." };
        }
        updates.set(entry.id, {
          ...item.review, status: "Reviewed", revision: item.review.revision + 1, savedAt,
        });
      }
      for (const [id, review] of updates) access.itemBankReviews.set(id, review);
      return { status: "saved", reviews: Object.fromEntries(updates) };
    },
  };
}
