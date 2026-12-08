import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AssessmentForm } from "@/features/learner/assessment-form";
import { learnerService } from "@/features/learner/service";
import { SessionUnavailable } from "@/features/learner/session-unavailable";

export const metadata: Metadata = { title: "Assessment" };

export default async function AssessmentPage({ params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  const session = await learnerService.getSession(sessionId);
  if (session.status === "unavailable") return <SessionUnavailable sessionId={sessionId} />;
  if (session.status === "complete") redirect(`/student/complete/${session.id}`);

  return <AssessmentForm key={session.id} initial={session} />;
}
