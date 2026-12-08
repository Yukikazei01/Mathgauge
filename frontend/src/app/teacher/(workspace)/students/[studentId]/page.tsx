import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, PageHeader } from "@/components/workspace";
import { CompetencyProfile } from "@/features/teacher/competency-profile";
import { getTeacherService } from "@/features/teacher/service";
import { SessionTable } from "@/features/teacher/tables";

export const metadata: Metadata = { title: "Learner profile" };

export default async function LearnerPage({ params }: { params: Promise<{ studentId: string }> }) {
  const { studentId } = await params;
  const service = await getTeacherService(`/teacher/students/${encodeURIComponent(studentId)}`);
  const detail = await service.getLearner(studentId);
  if (!detail) notFound();

  const { learner, sessions } = detail;

  return (
    <>
      <Link href="/teacher/students" className="text-link">All learners</Link>
      <PageHeader title={learner.participantCode} description={`Grade ${learner.learnerGrade} · Participant code`} />
      <CompetencyProfile sessions={sessions} />
      <Card className="teacher-section">
        <h2>All sessions</h2>
        <SessionTable sessions={sessions} showLearner={false} caption="Learner assessment history" />
      </Card>
    </>
  );
}
