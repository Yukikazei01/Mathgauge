import Link from "next/link";
import { DataTable, EmptyState, StatusBadge } from "@/components/workspace";
import { itemDifficultyLabels, responseTierLabels } from "@/lib/domain";
import type { TeacherSession } from "./contract";
import { PlacementChart } from "./placement-chart";
import { ReviewStatusBadge } from "./tables";
import { TeacherReviewSummary } from "./teacher-review-summary";

export function PlacementMovement({ session }: { session: TeacherSession }) {
  const movement = session.placementHistory;
  return (
    <section className="card teacher-section" aria-labelledby="placement-movement">
      <h2 id="placement-movement">Placement across items</h2>
      <p className="field-hint">Placement is the learner’s position on the assessment ladder after each response.</p>
      <div className="placement-layout">
        <PlacementChart movement={movement.map((step) => step.placement)} />
        <div>
          <h3 className="teacher-label">Recorded positions</h3>
          <DataTable caption="Recorded placement by item" columns={["Point in session", "Placement"]}>
            {movement.map(({ placement, position }) => (
              <tr key={position}><th scope="row">{position ? `After question ${position}` : "Before question 1"}</th><td>{placement}</td></tr>
            ))}
          </DataTable>
        </div>
      </div>
    </section>
  );
}

export function SessionEvidence({ session, selectedEvidence }: { session: TeacherSession; selectedEvidence?: string }) {
  return (
    <section className="card teacher-section" aria-labelledby="session-evidence">
      <h2 id="session-evidence">Item evidence</h2>
      <dl className="evidence-terms">
        <div><dt>Item difficulty</dt><dd>The level assigned to the question.</dd></div>
        <div><dt>Response tier</dt><dd>The level recorded for this single answer and explanation.</dd></div>
        <div><dt>Placement after item</dt><dd>The learner’s ladder position after this response.</dd></div>
      </dl>
      {!session.items.length ? (
        <EmptyState title="No item evidence" description="This session ended before any responses were submitted." />
      ) : (
        <ol className="evidence-list">
          {session.items.map((item) => (
            <li key={item.id} id={`evidence-${item.id}`}>
              <details className="teacher-disclosure evidence-row" open={selectedEvidence === item.id}>
                <summary>
                  <span>Question {item.position} <span className="evidence-prompt">{item.prompt}</span></span>
                  <ReviewStatusBadge status={item.review} />
                </summary>
                <div className="evidence-body">
                  <dl className="summary-list">
                    <div><dt>Item difficulty</dt><dd>{itemDifficultyLabels[item.itemDifficulty]}</dd></div>
                    <div><dt>Response tier</dt><dd>{item.original.responseTier ? responseTierLabels[item.original.responseTier] : "Pending resolution"}</dd></div>
                    <div><dt>Placement after item</dt><dd>{item.original.placementAfter ?? "Not applicable (fixed test)"}</dd></div>
                  </dl>
                  <dl className="evidence-response">
                    <div><dt>Answer</dt><dd className="numeric">{item.answer} <StatusBadge tone={item.original.answer.verdict === "Correct" ? "teal" : "neutral"}>{item.original.answer.verdict}</StatusBadge></dd></div>
                    <div><dt>Explanation</dt><dd>{item.explanation || "No explanation submitted"}</dd></div>
                    <div><dt>Original reasoning label</dt><dd>{item.original.reasoning.label ?? "Unavailable"}{item.original.reasoning.source === "rule" ? " · Rule-derived from missing explanation" : ""}</dd></div>
                  </dl>
                  {item.teacherReview && <section aria-label={`Teacher decision for question ${item.position}`}><h3 className="teacher-label">Saved teacher review</h3><TeacherReviewSummary review={item.teacherReview} /></section>}
                  <Link className="text-link" href={`/teacher/reviews/${session.id}/${item.id}`}>Open review for question {item.position}</Link>
                </div>
              </details>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
