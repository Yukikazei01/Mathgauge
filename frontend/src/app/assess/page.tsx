"use client";

import { useEffect, useMemo, useState } from "react";
import { api, type AssessmentItem, type Learner, type Submission } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { formatPercent } from "@/lib/utils";

/**
 * Dual-input assessment page.
 * Loads learners/items, submits numerical + explanation, and shows diagnostic results.
 */
export default function AssessPage() {
  const [learners, setLearners] = useState<Learner[]>([]);
  const [items, setItems] = useState<AssessmentItem[]>([]);
  const [learnerId, setLearnerId] = useState("");
  const [itemId, setItemId] = useState("");
  const [numerical, setNumerical] = useState("");
  const [explanation, setExplanation] = useState("");
  const [result, setResult] = useState<Submission | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  // Explicit flag — do not wrap async submit in startTransition (pending ends at first await).
  const [submitting, setSubmitting] = useState(false);

  // Fetch roster + item bank once on mount
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [l, i] = await Promise.all([api.learners(), api.items()]);
        if (cancelled) return;
        setLearners(l);
        setItems(i);
        if (l[0]) setLearnerId(l[0].id);
        if (i[0]) setItemId(i[0].id);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Failed to load assessment data");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  /** Currently selected item for prompt display. */
  const selectedItem = useMemo(() => items.find((i) => i.id === itemId), [items, itemId]);

  /** POST dual-input submission and store the diagnostic response. */
  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      const submission = await api.submit({
        learner_id: learnerId,
        item_id: itemId,
        numerical_answer: numerical,
        explanation_text: explanation,
      });
      setResult(submission);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submission failed");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <p className="text-[var(--muted)]">Loading assessment items…</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <p className="font-display text-4xl font-semibold text-[var(--teal-ink)]">Assess</p>
      <p className="mt-2 text-[var(--muted)]">
        Submit a numerical answer and a written explanation. MathGauge scores both signals.
      </p>

      {error && (
        <div
          role="alert"
          className="mt-6 border border-[var(--coral)]/40 bg-[var(--coral)]/10 px-4 py-3 text-sm text-[var(--coral)]"
        >
          {error}
        </div>
      )}

      <form onSubmit={onSubmit} className="mt-8 space-y-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="learner">Learner</Label>
            <select
              id="learner"
              value={learnerId}
              onChange={(e) => setLearnerId(e.target.value)}
              className="flex h-11 w-full rounded-md border border-[var(--teal-line)] bg-white/80 px-3 text-sm"
              required
            >
              {learners.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.display_name} · G{l.grade_level} {l.section}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="item">Item</Label>
            <select
              id="item"
              value={itemId}
              onChange={(e) => {
                setItemId(e.target.value);
                setResult(null);
              }}
              className="flex h-11 w-full rounded-md border border-[var(--teal-line)] bg-white/80 px-3 text-sm"
              required
            >
              {items.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.topic_code} · {item.prompt_en.slice(0, 48)}…
                </option>
              ))}
            </select>
          </div>
        </div>

        {selectedItem && (
          <div className="border-l-4 border-[var(--teal-mid)] bg-[var(--teal-mist)]/50 px-4 py-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--teal-mid)]">
              {selectedItem.topic_name} · Difficulty {selectedItem.difficulty}
            </p>
            <p className="mt-2 text-[var(--teal-ink)]">{selectedItem.prompt_en}</p>
            {selectedItem.prompt_fil && (
              <p className="mt-2 text-sm italic text-[var(--muted)]">{selectedItem.prompt_fil}</p>
            )}
          </div>
        )}

        <div className="space-y-2">
          <Label htmlFor="numerical">Numerical answer</Label>
          <Input
            id="numerical"
            value={numerical}
            onChange={(e) => setNumerical(e.target.value)}
            placeholder="e.g. 3/4 or 288"
            required
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="explanation">Explanation (EN / FIL / Taglish)</Label>
          <Textarea
            id="explanation"
            value={explanation}
            onChange={(e) => setExplanation(e.target.value)}
            placeholder="Ipaliwanag ang hakbang-hakbang… / Explain your steps…"
            required
            minLength={3}
          />
        </div>

        <Button id="submit-assessment" type="submit" disabled={submitting} size="lg">
          {submitting ? "Evaluating…" : "Submit dual input"}
        </Button>
      </form>

      {result && (
        <section className="animate-rise mt-10 border-t border-[var(--teal-line)] pt-8">
          <h2 className="font-display text-2xl font-semibold text-[var(--teal-ink)]">
            Diagnostic result
          </h2>
          <dl className="mt-6 grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs uppercase tracking-wider text-[var(--muted)]">Numerical</dt>
              <dd className="mt-1 text-lg font-semibold text-[var(--teal-ink)]">
                {result.numerical_correct ? "Correct" : "Incorrect"} ·{" "}
                {formatPercent(result.numerical_score)}
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-[var(--muted)]">Reasoning</dt>
              <dd className="mt-1 text-lg font-semibold text-[var(--teal-ink)]">
                {result.reasoning_label} ({result.reasoning_quality}/2)
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-[var(--muted)]">Overall</dt>
              <dd className="mt-1 text-lg font-semibold text-[var(--teal-ink)]">
                {formatPercent(result.overall_score)}
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-[var(--muted)]">Language</dt>
              <dd className="mt-1 text-lg font-semibold capitalize text-[var(--teal-ink)]">
                {result.language_detected}
              </dd>
            </div>
          </dl>

          <div className="mt-6">
            <h3 className="text-sm font-semibold text-[var(--teal-ink)]">Tagged misconceptions</h3>
            {result.tagged_misconceptions.length === 0 ? (
              <p className="mt-2 text-sm text-[var(--muted)]">None above similarity threshold.</p>
            ) : (
              <ul className="mt-3 space-y-3">
                {result.tagged_misconceptions.map((m) => (
                  <li key={m.code} className="border-l-2 border-[var(--coral)] pl-3">
                    <p className="font-medium text-[var(--teal-ink)]">
                      {m.label}{" "}
                      <span className="text-sm font-normal text-[var(--muted)]">
                        ({(m.similarity * 100).toFixed(0)}% sim)
                      </span>
                    </p>
                    {m.remediation_hint && (
                      <p className="mt-1 text-sm text-[var(--muted)]">{m.remediation_hint}</p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <p className="mt-6 text-sm text-[var(--muted)]">{result.diagnostic_notes}</p>
        </section>
      )}
    </div>
  );
}
