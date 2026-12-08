import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ActionLink, Card, PageHeader } from "@/components/workspace";
import { FocusOnRender } from "@/components/focus-on-render";
import { CompletionCleanup } from "@/features/learner/completion-cleanup";
import { learnerService } from "@/features/learner/service";
import { SessionUnavailable } from "@/features/learner/session-unavailable";

export const metadata: Metadata = { title: "Assessment complete" };

export default async function CompletePage({ params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  const session = await learnerService.getSession(sessionId);
  if (session.status === "unavailable") return <SessionUnavailable sessionId={sessionId} />;
  if (session.status === "active") redirect(`/student/assessment/${session.id}`);

  return (
    <Card className="entry-panel">
      <CompletionCleanup sessionId={session.id} />
      <PageHeader title="Assessment complete" headingId="assessment-complete-title" description="Thank you. Your responses have been sent for teacher review." />
      <FocusOnRender targetId="assessment-complete-title" />
      <ActionLink href="/">Back to MathGauge</ActionLink>
    </Card>
  );
}
