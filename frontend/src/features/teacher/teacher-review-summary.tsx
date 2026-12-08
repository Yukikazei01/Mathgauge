import { responseTierLabels } from "@/lib/domain";
import { reviewTime } from "./presentation";
import { misconceptionVerdictLabels, type TeacherReview } from "./review-contract";

const actionLabels = { confirm: "Confirmed", correct: "Corrected", later: "Deferred" } as const;

export function TeacherReviewSummary({ review }: { review: TeacherReview }) {
  return (
    <dl className="review-evidence">
      <div><dt>Decision</dt><dd>{actionLabels[review.action]}</dd></div>
      <div><dt>Saved reasoning label</dt><dd>{review.reasoningLabel ?? "Pending review"}</dd></div>
      <div><dt>Misconception verdict</dt><dd>{misconceptionVerdictLabels[review.misconceptionVerdict]}{review.misconceptionVerdict === "uncertain" && " · Provisional"}</dd></div>
      <div><dt>Reviewer</dt><dd>{review.reviewer} · <time dateTime={review.savedAt}>{reviewTime(review.savedAt)}</time></dd></div>
      {review.reviewedResponseTier && <div><dt>Teacher-reviewed response tier</dt><dd>{responseTierLabels[review.reviewedResponseTier]}</dd></div>}
      {review.reviewedTopicPlacement && <div><dt>Teacher-reviewed topic placement</dt><dd>{review.reviewedTopicPlacement}</dd></div>}
      <div className="review-full"><dt>Review note</dt><dd>{review.note}</dd></div>
    </dl>
  );
}
