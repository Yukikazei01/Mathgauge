"use client";

import { useRef, useState, type FormEvent } from "react";
import { FocusOnRender } from "@/components/focus-on-render";
import { saveItemReview } from "./actions";
import { reviewTime } from "./presentation";
import {
  teacherReasoningLabels, type MisconceptionVerdict,
  type RecommendationMutation, type ReviewAction, type ReviewField, type ReviewMutation, type ReviewSnapshot, type TeacherReasoningLabel,
} from "./review-contract";
import { ReviewStatusBadge } from "./tables";
import { TeacherReviewSummary } from "./teacher-review-summary";

type DraftSave = Omit<ReviewMutation, "mutationId" | "revision"> | Omit<RecommendationMutation, "mutationId" | "revision">;
type Feedback = { status: "saved" | "duplicate" | "stale" | "invalid" | "failure"; message: string; form: DraftSave["kind"]; fieldId?: string };

function invalidFieldId(form: DraftSave["kind"], field?: ReviewField) {
  const fields = {
    reviewer: form === "review" ? "reviewer-initials" : "recommendation-reviewer",
    note: "review-note", label: "corrected-label", verdict: "misconception-verdict", recommendation: "recommendation-text",
  };
  return field && fields[field];
}

function SaveFeedback({ feedback, resolveConflict }: { feedback: Feedback; resolveConflict: () => void }) {
  const saved = feedback.status === "saved" || feedback.status === "duplicate";
  const id = `${feedback.form}-save-feedback`;
  return (
    <div id={id} tabIndex={-1} className={saved ? "review-saved" : "form-alert"} role={saved ? "status" : "alert"}>
      <FocusOnRender targetId={feedback.fieldId ?? id} />
      <p>{feedback.message}</p>
      {feedback.status === "stale" && <button type="button" className="action action-secondary" onClick={resolveConflict}>Use latest saved version</button>}
    </div>
  );
}

export function ReviewWorkspace({
  sessionId, evidenceId, initial, canConfirm, hasProposal,
}: {
  sessionId: string;
  evidenceId: string;
  initial: ReviewSnapshot;
  canConfirm: boolean;
  hasProposal: boolean;
}) {
  const [snapshot, setSnapshot] = useState(initial);
  const [action, setAction] = useState<ReviewAction>(canConfirm ? "confirm" : "correct");
  const [label, setLabel] = useState<TeacherReasoningLabel | "">("");
  const [verdict, setVerdict] = useState<MisconceptionVerdict>(hasProposal ? initial.review?.misconceptionVerdict ?? "uncertain" : "no-proposal");
  const [note, setNote] = useState("");
  const [reviewer, setReviewer] = useState(initial.review?.reviewer ?? "");
  const [recommendationAction, setRecommendationAction] = useState<RecommendationMutation["action"]>("approve");
  const [recommendationText, setRecommendationText] = useState<string | null>(null);
  const [recommendationReviewer, setRecommendationReviewer] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [pending, setPending] = useState<DraftSave["kind"] | null>(null);
  const inFlight = useRef(false);
  const lastAttempt = useRef<{ fingerprint: string; mutationId: string } | null>(null);
  const stale = feedback?.status === "stale";

  async function save(draft: DraftSave) {
    if (inFlight.current || stale) return;

    const fingerprint = JSON.stringify({ ...draft, revision: snapshot.revision });
    const attempt = lastAttempt.current?.fingerprint === fingerprint
      ? lastAttempt.current
      : { fingerprint, mutationId: crypto.randomUUID() };
    lastAttempt.current = attempt;
    inFlight.current = true;
    setPending(draft.kind);
    setFeedback(null);

    try {
      const result = await saveItemReview(sessionId, evidenceId, { ...draft, mutationId: attempt.mutationId, revision: snapshot.revision });
      lastAttempt.current = null;
      if (!("snapshot" in result)) {
        setFeedback({
          status: "invalid", message: result.message, form: draft.kind,
          fieldId: invalidFieldId(draft.kind, result.status === "invalid" ? result.field : undefined),
        });
      } else {
        setSnapshot(result.snapshot);
        if (result.status === "stale") {
          setFeedback({ status: "stale", message: "A newer decision was saved. Your draft is still here. Read the latest decision before saving again.", form: draft.kind });
        } else {
          if (draft.kind === "review") setRecommendationText(null);
          const message = result.status === "duplicate" ? "This save was already recorded. The latest saved decision is shown."
            : draft.kind === "review" ? "Teacher review saved." : "Instructional recommendation saved.";
          setFeedback({ status: result.status, message, form: draft.kind });
        }
      }
    } catch {
      setFeedback({ status: "failure", message: "We couldn’t confirm the save. Your entries are still here. Retry to check.", form: draft.kind });
    } finally {
      inFlight.current = false;
      setPending(null);
    }
  }

  function submitReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void save({ kind: "review", action, reasoningLabel: label, misconceptionVerdict: verdict, reviewer, note });
  }

  const suggestion = snapshot.suggestion;
  const editText = recommendationText ?? snapshot.recommendation?.text ?? suggestion?.text ?? "";
  const recommendationInitials = recommendationReviewer ?? snapshot.recommendation?.reviewer ?? snapshot.review?.reviewer ?? reviewer;

  function submitRecommendation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void save({ kind: "recommendation", action: recommendationAction, text: recommendationAction === "edit" ? editText : "", reviewer: recommendationInitials });
  }

  function saveLabel(kind: DraftSave["kind"], label: string) {
    if (pending === kind) return "Saving…";
    return feedback?.status === "failure" && feedback.form === kind ? "Retry save" : label;
  }

  function invalidProps(id: string) {
    return feedback?.fieldId === id ? { "aria-invalid": true, "aria-describedby": `${feedback.form}-save-feedback` } : {};
  }

  return (
    <div className="review-decisions">
      <section className="card teacher-section" aria-labelledby="teacher-review">
        <div className="section-title">
          <h2 id="teacher-review">Teacher review</h2>
          <ReviewStatusBadge status={snapshot.status} />
        </div>
        {snapshot.review ? <TeacherReviewSummary review={snapshot.review} /> : <p className="field-hint">No teacher decision has been saved.</p>}
        {feedback?.form === "review" && <SaveFeedback feedback={feedback} resolveConflict={() => setFeedback(null)} />}
        {pending === "review" && <p role="status" className="field-hint">Saving teacher review…</p>}
        <form className="form-stack" onSubmit={submitReview} aria-busy={pending === "review"}>
          <fieldset className="form-stack" disabled={Boolean(pending)}>
            <div className="field">
              <label htmlFor="review-action">Review action</label>
              <select id="review-action" value={action} onChange={(event) => setAction(event.target.value as ReviewAction)}>
                <option value="confirm" disabled={!canConfirm}>Confirm original reasoning label</option>
                <option value="correct">Correct reasoning label</option>
                <option value="later">Review later</option>
              </select>
            </div>
            {action === "correct" && (
              <div className="field">
                <label htmlFor="corrected-label">Corrected reasoning label</label>
                <select id="corrected-label" value={label} onChange={(event) => setLabel(event.target.value as TeacherReasoningLabel | "")} required {...invalidProps("corrected-label")}>
                  <option value="">Choose a label</option>
                  {teacherReasoningLabels.map((option) => <option key={option}>{option}</option>)}
                </select>
              </div>
            )}
            {action !== "later" && (hasProposal ? (
              <div className="field">
                <label htmlFor="misconception-verdict">Misconception verdict</label>
                <select id="misconception-verdict" value={verdict} onChange={(event) => setVerdict(event.target.value as MisconceptionVerdict)} {...invalidProps("misconception-verdict")}>
                  <option value="uncertain">Uncertain</option>
                  <option value="confirmed">Confirmed</option>
                  <option value="rejected">Rejected</option>
                </select>
              </div>
            ) : <p className="field-hint"><strong>Misconception verdict</strong> No proposal</p>)}
            <div className="field">
              <label htmlFor="review-note">Review note</label>
              <textarea id="review-note" rows={3} value={note} onChange={(event) => setNote(event.target.value)} maxLength={1200} required {...invalidProps("review-note")} />
            </div>
            <div className="field">
              <label htmlFor="reviewer-initials">Reviewer initials</label>
              <input id="reviewer-initials" value={reviewer} onChange={(event) => setReviewer(event.target.value)} maxLength={8} autoComplete="off" required {...invalidProps("reviewer-initials")} />
            </div>
          </fieldset>
          <button className="action" type="submit" disabled={Boolean(pending) || stale}>{saveLabel("review", action === "later" ? "Save for later" : "Save review")}</button>
        </form>
      </section>
      <section className="card teacher-section" aria-labelledby="instructional-focus">
        <h2 id="instructional-focus">Instructional focus</h2>
        {feedback?.form === "recommendation" && <SaveFeedback feedback={feedback} resolveConflict={() => setFeedback(null)} />}
        {pending === "recommendation" && <p role="status" className="field-hint">Saving recommendation…</p>}
        {snapshot.review?.misconceptionVerdict === "uncertain" && <p className="field-hint">The misconception remains provisional. Use follow-up evidence before assigning misconception-specific practice.</p>}
        {!suggestion ? (
          <p className="field-hint">{snapshot.status === "Reviewed" ? "No targeted instructional focus is suggested for this review." : "Save a completed review to generate an instructional suggestion."}</p>
        ) : (
          <>
            <div className="recommendation-proposal">
              <h3>Proposed recommendation</h3>
              <p className="field-hint">{suggestion.basis}</p>
              <p>{suggestion.text}</p>
            </div>
            {snapshot.recommendation && (
              <div className="recommendation-saved">
                <h3>{snapshot.recommendation.action === "approve" ? "Teacher-approved recommendation" : "Teacher-edited recommendation"}</h3>
                <p>{snapshot.recommendation.text}</p>
                <p className="field-hint">{snapshot.recommendation.reviewer} · <time dateTime={snapshot.recommendation.savedAt}>{reviewTime(snapshot.recommendation.savedAt)}</time></p>
              </div>
            )}
            <form className="form-stack" onSubmit={submitRecommendation} aria-busy={pending === "recommendation"}>
              <fieldset className="form-stack" disabled={Boolean(pending)}>
                <div className="field">
                  <label htmlFor="recommendation-action">Recommendation action</label>
                  <select id="recommendation-action" value={recommendationAction} onChange={(event) => setRecommendationAction(event.target.value as RecommendationMutation["action"])}>
                    <option value="approve">Approve proposal</option>
                    <option value="edit">Edit recommendation</option>
                  </select>
                </div>
                {recommendationAction === "edit" && <div className="field">
                  <label htmlFor="recommendation-text">Edited recommendation</label>
                  <textarea id="recommendation-text" rows={3} maxLength={1200} value={editText} onChange={(event) => setRecommendationText(event.target.value)} required {...invalidProps("recommendation-text")} />
                </div>}
                <div className="field">
                  <label htmlFor="recommendation-reviewer">Recommendation reviewer initials</label>
                  <input id="recommendation-reviewer" value={recommendationInitials} onChange={(event) => setRecommendationReviewer(event.target.value)} maxLength={8} autoComplete="off" required {...invalidProps("recommendation-reviewer")} />
                </div>
              </fieldset>
              <button className="action action-secondary" type="submit" disabled={Boolean(pending) || stale}>{saveLabel("recommendation", "Save recommendation")}</button>
            </form>
          </>
        )}
      </section>
    </div>
  );
}
