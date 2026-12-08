import Link from "next/link";
import { DataTable, EmptyState, StatusBadge } from "@/components/workspace";
import type { LearnerSummary, SessionStatus, TeacherSession } from "./contract";
import type { ReviewStatus } from "./review-contract";
import { sessionDate, summarizeEvidence } from "./presentation";

export function SessionStatusBadge({ status }: { status: SessionStatus }) {
  return <StatusBadge tone={status === "Completed" ? "teal" : "amber"}>{status}</StatusBadge>;
}

export function ReviewStatusBadge({ status }: { status: ReviewStatus | "No flags" }) {
  return <StatusBadge tone={status === "Pending review" ? "amber" : status === "Reviewed" ? "teal" : "neutral"}>{status}</StatusBadge>;
}

export function LearnerTable({ learners }: { learners: readonly LearnerSummary[] }) {
  if (!learners.length) return <EmptyState title="No learners found" description="Clear your filters to see all available learners." />;

  return (
    <DataTable caption="Learner roster" columns={["Participant code", "Grade", "Topics assessed", "Sessions"]}>
      {learners.map((learner) => (
        <tr key={learner.id}>
          <td><Link className="text-link room-code" href={`/teacher/students/${learner.id}`}>{learner.participantCode}</Link></td>
          <td className="numeric">{learner.learnerGrade}</td>
          <td>{learner.assessedTopics.join(", ") || "Unassessed"}</td>
          <td className="numeric">{learner.sessionCount}</td>
        </tr>
      ))}
    </DataTable>
  );
}

export function SessionTable({
  sessions, showLearner = true, caption = "Assessment sessions",
}: {
  sessions: readonly TeacherSession[];
  showLearner?: boolean;
  caption?: string;
}) {
  if (!sessions.length) return <EmptyState title="No sessions" description="Assessment sessions will appear here when available." />;

  const columns = showLearner ? ["Session", "Participant", "Date", "Status"] : ["Session", "Date", "Status"];

  return (
    <DataTable caption={caption} columns={columns}>
      {sessions.map((session) => (
        <tr key={session.id}>
          <td>
            <Link className="text-link" href={`/teacher/sessions/${session.id}`}>{session.customTest?.title ?? session.topic}</Link>
            <div className="field-hint session-reference">{session.id}</div>
          </td>
          {showLearner && <td><Link className="text-link room-code" href={`/teacher/students/${session.learnerId}`}>{session.participantCode}</Link></td>}
          <td><time dateTime={session.endedAt}>{sessionDate(session.endedAt)}</time></td>
          <td><SessionStatusBadge status={session.status} /></td>
        </tr>
      ))}
    </DataTable>
  );
}

export function ReasoningCounts({ session }: { session: TeacherSession }) {
  return (
    <dl className="reasoning-counts">
      {summarizeEvidence(session).reasoning.map(({ label, count }) => (
        <div key={label}><dt>{label}</dt><dd className="numeric">{count}</dd></div>
      ))}
    </dl>
  );
}
