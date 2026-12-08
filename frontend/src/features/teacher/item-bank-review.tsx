"use client";

import { useRef, useState, type FormEvent } from "react";
import { FocusOnRender } from "@/components/focus-on-render";
import { reviewTime } from "./presentation";
import { saveBankItemReview } from "./item-bank-actions";
import { itemChecks, itemCheckValues, type ItemBankReview, type ItemBankReviewInput, type ItemCheckValue } from "./item-bank-contract";
import { ItemBankStatusBadge } from "./item-bank-status";

export function ItemBankReviewPanel({ id, initial }: { id: string; initial: ItemBankReview }) {
  const [review, setReview] = useState(initial);
  const [checks, setChecks] = useState(initial.checks);
  const [note, setNote] = useState(initial.note);
  const [action, setAction] = useState<ItemBankReviewInput["action"]>("checks");
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "saved" | "error" | "stale"; message: string; fieldId?: string } | null>(null);
  const busy = useRef(false);

  function invalidProps(id: string) {
    return feedback?.fieldId === id ? { "aria-invalid": true, "aria-describedby": "bank-review-feedback" } : {};
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current || feedback?.type === "stale") return;
    busy.current = true;
    setPending(true);
    setFeedback(null);
    try {
      const result = await saveBankItemReview(id, { checks, note, action, revision: review.revision });
      if (result.status === "saved") {
        const saved = result.reviews[id];
        setReview(saved);
        setChecks(saved.checks);
        setNote(saved.note);
        setFeedback({ type: "saved", message: "Item review saved." });
      } else {
        const field = result.status === "invalid" ? result.field : undefined;
        const fieldId = field === "note" ? "bank-note" : field === "action" ? "bank-review-action" : field && `bank-check-${field}`;
        setFeedback({ type: result.status === "stale" ? "stale" : "error", message: result.message, fieldId });
      }
    } catch {
      setFeedback({ type: "error", message: "We couldn’t verify the save. Your checks and note are still here. Try again." });
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  return (
    <section className="card teacher-section" aria-labelledby="bank-item-review">
      <div className="section-title"><h2 id="bank-item-review">Item review</h2><ItemBankStatusBadge status={review.status} /></div>
      {review.savedAt && <p className="field-hint">Last saved <time dateTime={review.savedAt}>{reviewTime(review.savedAt)}</time></p>}
      {feedback && <div id="bank-review-feedback" tabIndex={-1} className={feedback.type === "saved" ? "review-saved" : "form-alert"} role={feedback.type === "saved" ? "status" : "alert"}>
        <FocusOnRender targetId={feedback.fieldId ?? "bank-review-feedback"} />
        <p>{feedback.message}</p>
        {feedback.type === "stale" && <button className="action action-secondary" type="button" onClick={() => window.location.reload()}>Reload saved review</button>}
      </div>}
      <form className="form-stack" onSubmit={submit} aria-busy={pending}>
        <fieldset className="form-stack" disabled={pending}>
          <legend className="sr-only">Quality checks</legend>
          {itemChecks.map(([key, label]) => (
            <div className="field" key={key}>
              <label htmlFor={`bank-check-${key}`}>{label}</label>
              <select id={`bank-check-${key}`} value={checks[key]} onChange={(event) => {
                const value = event.target.value as ItemCheckValue;
                setChecks((previous) => ({ ...previous, [key]: value }));
              }} {...invalidProps(`bank-check-${key}`)}>
                {itemCheckValues.map((state) => <option key={state}>{state}</option>)}
              </select>
            </div>
          ))}
          <div className="field">
            <label htmlFor="bank-note">Review note</label>
            <textarea id="bank-note" rows={3} value={note} maxLength={1200} onChange={(event) => setNote(event.target.value)} required={action === "revise"} {...invalidProps("bank-note")} />
          </div>
          <div className="field">
            <label htmlFor="bank-review-action">Save as</label>
            <select id="bank-review-action" value={action} onChange={(event) => setAction(event.target.value as ItemBankReviewInput["action"])} {...invalidProps("bank-review-action")}>
              <option value="checks">Save checks for review</option>
              <option value="reviewed">Mark reviewed</option>
              <option value="revise">Record revision needed</option>
            </select>
          </div>
        </fieldset>
        <button className="action" type="submit" disabled={pending || feedback?.type === "stale"}>{pending ? "Saving…" : "Save item review"}</button>
      </form>
    </section>
  );
}
