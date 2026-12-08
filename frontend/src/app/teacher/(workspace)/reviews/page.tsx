import type { Metadata } from "next";
import Link from "next/link";
import { Card, EmptyState, PageHeader } from "@/components/workspace";
import { assessmentTopics } from "@/lib/domain";
import {
  evaluationModeLabels, reviewStatuses, type ReviewFilters,
} from "@/features/teacher/review-contract";
import { getTeacherService } from "@/features/teacher/service";
import { ReviewStatusBadge } from "@/features/teacher/tables";

export const metadata: Metadata = { title: "Review queue" };

export default async function ReviewsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams;
  const filters: ReviewFilters = {
    sessionId: typeof query.session === "string" && query.session ? query.session.slice(0, 80) : undefined,
    topic: assessmentTopics.find((topic) => query.topic === topic),
    grade: query.grade === "5" ? 5 : query.grade === "6" ? 6 : undefined,
    mode: query.mode === "model" || query.mode === "heuristic" ? query.mode : undefined,
    status: query.status === "all" ? undefined : reviewStatuses.find((status) => query.status === status) ?? "Pending review",
  };
  const route = "/teacher/reviews";
  const params = new URLSearchParams();
  if (filters.sessionId) params.set("session", filters.sessionId);
  if (filters.topic) params.set("topic", filters.topic);
  if (filters.grade) params.set("grade", String(filters.grade));
  if (filters.mode) params.set("mode", filters.mode);
  if (filters.status !== "Pending review") params.set("status", filters.status ?? "all");
  const service = await getTeacherService(params.size ? `${route}?${params}` : route);
  const entries = await service.listReviews(filters);

  return (
    <>
      <PageHeader title="Review queue" description="Inspect the evidence behind a flagged response and record a teacher decision." />
      <Card className="teacher-section">
        {filters.sessionId && <div className="teacher-actions">
          <Link className="text-link" href={`/teacher/sessions/${encodeURIComponent(filters.sessionId)}`}>Back to session</Link>
          <Link className="text-link" href={route}>All sessions</Link>
        </div>}
        <details className="teacher-disclosure" open={params.size > 0}>
          <summary>Review filters</summary>
          <form className="teacher-filter" action={route} method="get" aria-label="Filter responses">
            {filters.sessionId && <input name="session" type="hidden" value={filters.sessionId} />}
            <div className="field">
              <label htmlFor="review-topic">Topic</label>
              <select id="review-topic" name="topic" defaultValue={filters.topic ?? ""}>
                <option value="">All topics</option>
                {assessmentTopics.map((topic) => <option key={topic}>{topic}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="review-grade">Grade</label>
              <select id="review-grade" name="grade" defaultValue={filters.grade ?? ""}>
                <option value="">All grades</option><option value="5">Grade 5</option><option value="6">Grade 6</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="review-mode">Evaluation mode</label>
              <select id="review-mode" name="mode" defaultValue={filters.mode ?? ""}>
                <option value="">All modes</option>
                {Object.entries(evaluationModeLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="review-status">Status</label>
              <select id="review-status" name="status" defaultValue={filters.status ?? "all"}>
                <option value="all">All statuses</option>
                {reviewStatuses.map((status) => <option key={status}>{status}</option>)}
              </select>
            </div>
            <div className="teacher-actions">
              <button className="action" type="submit">Apply filters</button>
              <Link href={filters.sessionId ? `${route}?${new URLSearchParams({ session: filters.sessionId })}` : route} className="action action-secondary">Reset filters</Link>
            </div>
          </form>
        </details>
        <p className="field-hint">{entries.length} {entries.length === 1 ? "response" : "responses"} · {filters.status ?? "All statuses"}</p>
      </Card>
      {!entries.length && <EmptyState title="No matching responses" description="Change the filters to see other responses." />}
      {entries.length > 0 && (
        <ul className="review-queue">
          {entries.map(({ session, item, position }) => {
            const reasons = item.reviewReasons;
            return (
              <li key={item.id} className="card teacher-section">
                <div className="section-title">
                  <h2>{session.participantCode} · {session.topic}</h2>
                  <ReviewStatusBadge status={item.review} />
                </div>
                <p className="field-hint">Grade {session.learnerGrade} · {evaluationModeLabels[session.evaluationMode]} · {session.id} · Question {position}</p>
                <p><strong>Review reason</strong> {item.teacherReview?.action === "later" ? "Teacher deferred review. " : ""}{reasons.join(" · ") || (item.teacherReview?.action === "later" ? "" : "No original flag")}</p>
                <Link className="text-link" href={`/teacher/reviews/${session.id}/${item.id}`} aria-label={`Open review for ${session.participantCode}, ${session.id}, question ${position}`}>Open item review</Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
