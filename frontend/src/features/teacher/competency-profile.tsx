import Link from "next/link";
import { StatusBadge } from "@/components/workspace";
import { assessmentTopics } from "@/lib/domain";
import type { TeacherSession } from "./contract";
import { sessionDate, summarizeEvidence } from "./presentation";
import { ReasoningCounts, ReviewStatusBadge, SessionStatusBadge, SessionTable } from "./tables";

export function CompetencyProfile({ sessions }: { sessions: readonly TeacherSession[] }) {
  return (
    <section className="teacher-profiles" aria-labelledby="competency-profile">
      <div className="teacher-subheading">
        <h2 id="competency-profile">Mathematics Competency Profile</h2>
        <p>Each topic shows the latest completed session with responses, or the latest early-ended session with responses when that’s the only evidence.</p>
      </div>
      <div className="profile-grid">
        {assessmentTopics.map((topic) => {
          const history = sessions.filter((session) => session.topic === topic);
          const assessed = history.filter((session) => session.placementHistory.length > 1);
          const current = assessed.find((session) => session.status === "Completed") ?? assessed[0];
          const summary = current ? summarizeEvidence(current) : undefined;

          return (
            <section key={topic} className="card teacher-section profile-topic">
              <div className="section-title">
                <h3>{topic}</h3>
                <StatusBadge>{summary?.finalPlacement ?? "Unassessed"}</StatusBadge>
              </div>
              {current && summary ? (
                <>
                  <p className="field-hint">Source session <Link className="text-link session-reference" href={`/teacher/sessions/${current.id}`}>{current.id}</Link> · <time dateTime={current.endedAt}>{sessionDate(current.endedAt)}</time></p>
                  <div className="teacher-actions"><SessionStatusBadge status={current.status} /><ReviewStatusBadge status={summary.review} /></div>
                  <dl className="summary-list">
                    <div><dt>Items attempted</dt><dd className="numeric">{summary.attempted}</dd></div>
                    <div><dt>Answer accuracy</dt><dd className="numeric">{summary.accuracy}</dd></div>
                  </dl>
                  <h4 className="teacher-label">Original reasoning labels</h4>
                  <ReasoningCounts session={current} />
                </>
              ) : <p className="field-hint">No attempted items are recorded for this topic.</p>}
              {history.length > 0 && (
                <details className="teacher-disclosure">
                  <summary>{topic} session history ({history.length})</summary>
                  <SessionTable sessions={history} showLearner={false} caption={`${topic} session history`} />
                </details>
              )}
            </section>
          );
        })}
      </div>
    </section>
  );
}
