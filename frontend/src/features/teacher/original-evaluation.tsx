import { StatusBadge } from "@/components/workspace";
import { itemDifficultyLabels, responseTierLabels } from "@/lib/domain";
import { evaluationModeLabels, type EvaluationMode, type MisconceptionEvidence } from "../demo/evaluation";
import type { TeacherItem } from "./contract";

const unavailable = "Unavailable";
const matchLabels: Record<MisconceptionEvidence["state"], string> = {
  unavailable, "not-eligible": "Not eligible for matching", "no-proposal": "No proposal (weak match)",
  uncertain: "Uncertain (competing matches)", proposed: "Provisional proposal",
};
const modelMissing = {
  heuristic: "Unavailable in heuristic mode", "rule-derived": "Unavailable for rule-derived evidence", "not-recorded": unavailable,
};

export function OriginalEvaluationPanel({ item, mode }: { item: TeacherItem; mode: EvaluationMode }) {
  const { original } = item;
  const { reasoning, misconception } = original;
  const reasons = item.reviewReasons;
  const model = reasoning.model;
  const candidates = "candidates" in misconception ? misconception.candidates : [];

  return (
    <section className="card teacher-section" aria-labelledby="original-evaluation">
      <div className="section-title">
        <h2 id="original-evaluation">Original evaluation</h2>
        <StatusBadge tone={mode === "heuristic" ? "amber" : "neutral"}>{evaluationModeLabels[mode]}</StatusBadge>
      </div>
      {reasons.length > 0 && <p className="field-hint"><strong>Review reason</strong> {reasons.join(" · ")}</p>}
      <dl className="review-evidence">
        <div><dt>Item prompt</dt><dd>{item.prompt}</dd></div>
        <div><dt>Item difficulty</dt><dd>{itemDifficultyLabels[item.itemDifficulty]}</dd></div>
        <div><dt>Learner answer</dt><dd>{item.answer || unavailable}</dd></div>
        <div><dt>Expected answer</dt><dd>{original.expectedAnswer ?? unavailable}</dd></div>
        <div><dt>Learner explanation</dt><dd>{item.explanation || "Unavailable (no explanation submitted)"}</dd></div>
        <div><dt>Expected reasoning</dt><dd>{original.expectedReasoning ?? unavailable}</dd></div>
        <div><dt>Answer result</dt><dd>{original.answer.verdict}{original.answer.verdict === "Unclear" ? " · Pending resolution" : ""}</dd></div>
        <div><dt>Answer type</dt><dd>{original.answer.kind === "numeric" ? "Numeric" : "Reviewed text"}</dd></div>
        {original.acceptedAnswerFormat && (
          <div><dt>Answer comparison</dt><dd>{original.acceptedAnswerFormat.comparison === "approximate" ? "Approximate (±0.01)" : original.acceptedAnswerFormat.comparison === "exact" ? "Exact or equivalent" : "Reviewed text"}</dd></div>
        )}
        <div><dt>Reasoning label</dt><dd>{reasoning.label ?? unavailable}{reasoning.source === "rule" && <span className="field-hint"> · Rule-derived from missing explanation</span>}</dd></div>
        <div>
          <dt>Reasoning Score</dt>
          <dd className="numeric">{model.state === "scripted" ? `${model.score.toFixed(2)} / 100` : modelMissing[model.reason]}</dd>
          {model.state === "scripted" && <dd className="field-hint">Scripted example of a model-derived score.</dd>}
        </div>
        <div>
          <dt>Classifier confidence</dt>
          <dd className="numeric">{model.state === "scripted" ? model.confidence.toFixed(4) : unavailable}</dd>
          <dd className="field-hint">0–1 scale</dd>
        </div>
        <div><dt>Expected-reasoning similarity</dt><dd className="numeric">{reasoning.expectedReasoningSimilarity?.toFixed(2) ?? unavailable}</dd></div>
        <div>
          <dt>Misconception matching</dt>
          <dd>{matchLabels[misconception.state]}</dd>
          {candidates.length > 0 && <dd><ul>{candidates.map((candidate) => <li key={candidate.code}>{candidate.label} · {candidate.similarity.toFixed(2)}</li>)}</ul></dd>}
        </div>
        <div><dt>Response tier</dt><dd>{original.responseTier ? responseTierLabels[original.responseTier] : "Pending resolution"}</dd></div>
        <div><dt>Resulting placement</dt><dd>{original.placementAfter ?? "Not applicable (fixed test)"}</dd></div>
      </dl>
      <details className="teacher-disclosure">
        <summary>Model and calibration evidence</summary>
        {model.state === "scripted" && <p className="field-hint">Synthetic evidence record. No model or calibration ran for this response.</p>}
        <dl className="review-evidence">
          <div><dt>Example calibrated probabilities (0–1)</dt><dd>{model.state === "scripted" ? (
            <ul>{Object.entries(model.calibratedProbabilities).map(([label, probability]) => <li key={label}>{label} <span className="numeric">{probability.toFixed(4)}</span></li>)}</ul>
          ) : unavailable}</dd></div>
          <div><dt>Original highest-probability class</dt><dd>{model.state === "scripted" ? model.highestProbabilityClass : unavailable}</dd></div>
          <div><dt>Evidence record</dt><dd>{model.state === "scripted" ? model.evidenceId : unavailable}</dd></div>
          <div><dt>Model version</dt><dd>{model.state === "scripted" ? model.modelVersion : unavailable}</dd></div>
          <div><dt>Calibration version</dt><dd>{model.state === "scripted" ? model.calibrationVersion : unavailable}</dd></div>
        </dl>
      </details>
    </section>
  );
}
