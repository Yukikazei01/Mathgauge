"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { DataTable, EmptyState } from "@/components/workspace";
import { itemDifficultyLabels } from "@/lib/domain";
import { reviewCheckedItems } from "./item-bank-actions";
import { itemBankPath, itemChecksPassed, type ItemBankFilters, type ItemBankSummary } from "./item-bank-contract";
import { ItemBankStatusBadge } from "./item-bank-status";

export function ItemBankList({ items, filters }: { items: readonly ItemBankSummary[]; filters: ItemBankFilters }) {
  const [selected, setSelected] = useState<string[]>([]);
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<{ error: boolean; text: string } | null>(null);
  const busy = useRef(false);

  const selectable = (item: ItemBankSummary) => item.review.status !== "Reviewed" && itemChecksPassed(item.review.checks);
  const selection = items.filter((item) => selected.includes(item.id) && selectable(item))
    .map(({ id, review }) => ({ id, revision: review.revision }));

  async function markReviewed() {
    if (busy.current || !selection.length) return;
    busy.current = true;
    setPending(true);
    setFeedback(null);
    try {
      const result = await reviewCheckedItems(selection);
      if (result.status === "saved") {
        setSelected([]);
        setFeedback({ error: false, text: `Marked ${Object.keys(result.reviews).length} selected items reviewed.` });
      } else {
        setFeedback({ error: true, text: result.message });
      }
    } catch {
      setFeedback({ error: true, text: "We couldn’t verify the save. The selection is still here. Retry or reload to check the saved statuses." });
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  return (
    <section className="card teacher-section" aria-label="Sample assessment items">
      {feedback && <p className={feedback.error ? "form-alert" : "review-saved"} role={feedback.error ? "alert" : "status"}>{feedback.text}</p>}
      {items.length ? (
        <>
          <div className="teacher-actions">
            <button className="action action-secondary" type="button" onClick={markReviewed} disabled={pending || !selection.length}>
              {pending ? "Saving…" : "Mark selected reviewed"}
            </button>
            <span className="field-hint" aria-live="polite">{selection.length} selected</span>
          </div>
          <p className="field-hint">Items become selectable after all five checks pass and are saved.</p>
          <div className="item-bank-table">
            <p className="field-hint narrow-table-hint">Scroll the table to see all item fields.</p>
            <DataTable caption="Sample assessment items" columns={["Select", "Item ID", "Prompt preview", "Topic", "MATATAG competency", "Item grade", "Difficulty", "Review state"]}>
              {items.map((item) => (
                <tr key={item.id}>
                  <td>
                    <input type="checkbox" aria-label={`Select ${item.id}`} checked={selected.includes(item.id) && selectable(item)}
                      disabled={pending || !selectable(item)} onChange={(event) => {
                        const checked = event.target.checked;
                        setSelected((previous) => checked ? [...previous, item.id] : previous.filter((id) => id !== item.id));
                      }} />
                  </td>
                  <td><Link className="text-link" href={itemBankPath(filters, item.id)}>{item.id}</Link></td>
                  <td><p className="item-prompt-preview">{item.prompt}</p></td>
                  <td>{item.topic}</td>
                  <td>{item.competency}</td>
                  <td className="numeric">{item.itemGrade}</td>
                  <td>{itemDifficultyLabels[item.difficulty]}</td>
                  <td><ItemBankStatusBadge status={item.review.status} /></td>
                </tr>
              ))}
            </DataTable>
          </div>
        </>
      ) : <EmptyState title="No matching items" description="Change or reset the filters to see other sample items." />}
    </section>
  );
}
