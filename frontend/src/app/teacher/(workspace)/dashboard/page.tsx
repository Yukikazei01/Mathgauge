import type { Metadata } from "next";
import Link from "next/link";
import { ActionLink, Card, PageHeader } from "@/components/workspace";
import { getTeacherService } from "@/features/teacher/service";
import { SessionTable } from "@/features/teacher/tables";

export const metadata: Metadata = { title: "Teacher dashboard" };

export default async function DashboardPage() {
  const service = await getTeacherService("/teacher/dashboard");
  const dashboard = await service.getDashboard();

  return (
    <>
      <PageHeader title="Dashboard" description="See assessment activity and responses that need teacher review." />
      <dl className="dashboard-totals" aria-label="Assessment totals">
        <div className="card dashboard-total"><dt>Completed sessions</dt><dd className="numeric">{dashboard.completedSessions}</dd></div>
        <div className="card dashboard-total"><dt>Pending flagged responses</dt><dd><span className="numeric">{dashboard.pendingResponses}</span><Link className="text-link" href="/teacher/reviews">Open review queue</Link></dd></div>
        <div className="card dashboard-total"><dt>Learners assessed</dt><dd><span className="numeric">{dashboard.learnersAssessed}</span><Link className="text-link" href="/teacher/students">View learners</Link></dd></div>
      </dl>
      <Card className="teacher-section">
        <div className="section-title">
          <h2>Recent sessions</h2>
          {!dashboard.recentSessions.length && <ActionLink href="/teacher/students" secondary>View learner roster</ActionLink>}
        </div>
        <SessionTable sessions={dashboard.recentSessions} caption="Recent assessment sessions" />
      </Card>
    </>
  );
}
