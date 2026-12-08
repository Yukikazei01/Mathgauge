import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionLink, Card, PageHeader } from "@/components/workspace";
import { getTeacherService } from "@/features/teacher/service";
import { sessionDate, summarizeEvidence } from "@/features/teacher/presentation";
import { PlacementMovement, SessionEvidence } from "@/features/teacher/session-evidence";
import { ReasoningCounts, ReviewStatusBadge, SessionStatusBadge } from "@/features/teacher/tables";
import { evaluationModeLabels } from "@/features/teacher/review-contract";

export const metadata: Metadata = { title: "Session details" };
const endReasons = { "item-cap": "10 accepted items", "tier-exhausted": "Current tier exhausted", "test-complete": "All test questions answered", "early-exit": "Early exit" } as const;

export default async function SessionPage({
  params, searchParams,
}: {
  params: Promise<{ sessionId: string }>;
  searchParams: Promise<{ evidence?: string | string[] }>;
}) {
  const [{ sessionId }, { evidence }] = await Promise.all([params, searchParams]);
  const path = `/teacher/sessions/${encodeURIComponent(sessionId)}`;
  const selectedEvidence = typeof evidence === "string" ? evidence : undefined;
  const service = await getTeacherService(selectedEvidence ? `${path}?${new URLSearchParams({ evidence: selectedEvidence })}` : path);
  const session = await service.getSession(sessionId);
  if (!session) notFound();

  const summary = summarizeEvidence(session);

  return (
    <>
      <Link href={`/teacher/students/${session.learnerId}`} className="text-link">Back to {session.participantCode}’s profile</Link>
      <PageHeader title={session.customTest?.title ?? session.topic} description={`Session ${session.id}`} />
      {session.evaluationMode === "heuristic" && (
        <aside className="mode-notice" aria-label="Evaluation notice">
          <strong>Heuristic mode</strong>
          <p>This sample represents model-unavailable fallback with scripted heuristic outcomes. Teacher review is required, and a comparable model score is unavailable.</p>
        </aside>
      )}
      <Card className="teacher-section">
        <div className="section-title"><h2>Session details</h2><div className="teacher-actions"><SessionStatusBadge status={session.status} /><ReviewStatusBadge status={summary.review} /></div></div>
        <dl className="summary-list">
          <div><dt>Participant code</dt><dd className="room-code">{session.participantCode}</dd></div>
          {session.customTest && <><div><dt>Test code</dt><dd className="room-code">{session.customTest.code}</dd></div><div><dt>Topic</dt><dd>{session.topic}</dd></div></>}
          <div><dt>Learner grade</dt><dd className="numeric">{session.learnerGrade}</dd></div>
          <div><dt>Ended on</dt><dd><time dateTime={session.endedAt}>{sessionDate(session.endedAt)}</time></dd></div>
          <div><dt>Evaluation mode</dt><dd>{evaluationModeLabels[session.evaluationMode]}</dd></div>
          <div><dt>End reason</dt><dd>{session.endReason ? endReasons[session.endReason] : "Unavailable"}</dd></div>
          <div><dt>Final placement</dt><dd>{summary.finalPlacement}</dd></div>
          <div><dt>Items attempted</dt><dd className="numeric">{summary.attempted}</dd></div>
          <div><dt>Answer accuracy</dt><dd className="numeric">{summary.accuracy}</dd></div>
        </dl>
        {summary.pending > 0 && <ActionLink href={`/teacher/reviews?${new URLSearchParams({ session: session.id })}`}>Review flagged responses ({summary.pending})</ActionLink>}
      </Card>
      {!session.customTest && <PlacementMovement session={session} />}
      <Card className="teacher-section">
        <h2>Original reasoning-label distribution</h2>
        <ReasoningCounts session={session} />
      </Card>
      <SessionEvidence session={session} selectedEvidence={selectedEvidence} />
    </>
  );
}
