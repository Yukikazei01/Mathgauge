import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/workspace";
import { OriginalEvaluationPanel } from "@/features/teacher/original-evaluation";
import { ReviewWorkspace } from "@/features/teacher/review-workspace";
import { getTeacherService } from "@/features/teacher/service";
import { misconceptionProposal } from "@/features/demo/evaluation";

export const metadata: Metadata = { title: "Item review" };

export default async function ItemReviewPage({ params }: { params: Promise<{ sessionId: string; evidenceId: string }> }) {
  const { sessionId, evidenceId } = await params;
  const path = `/teacher/reviews/${encodeURIComponent(sessionId)}/${encodeURIComponent(evidenceId)}`;
  const service = await getTeacherService(path);
  const detail = await service.getItemReview(sessionId, evidenceId);
  if (!detail) notFound();

  const { session, item, position, snapshot } = detail;
  return (
    <>
      <div className="teacher-actions">
        <Link href="/teacher/reviews" className="text-link">Review queue</Link>
        <Link href={`/teacher/sessions/${session.id}?evidence=${item.id}#evidence-${item.id}`} className="text-link">Back to session</Link>
      </div>
      <PageHeader title="Item review" description={`${session.participantCode} · Grade ${session.learnerGrade} · ${session.topic} · ${session.id} · Question ${position}`} />
      <div className="review-layout">
        <OriginalEvaluationPanel item={item} mode={session.evaluationMode} />
        <ReviewWorkspace sessionId={session.id} evidenceId={item.id} initial={snapshot} canConfirm={item.original.reasoning.label !== null} hasProposal={Boolean(misconceptionProposal(item.original.misconception))} />
      </div>
    </>
  );
}
