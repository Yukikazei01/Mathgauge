"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { api, type QuizItemPublic, type StudentSubmissionResponse } from "@/lib/api";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const EXPLANATION_MAX = 1200;

/**
 * Student dual-input assessment screen for one MATATAG item.
 * Expects `session_id`, `session_code`, and `student_name` query params (from /join).
 */
export function StudentAssessClient() {
  const params = useParams<{ item_id: string }>();
  const searchParams = useSearchParams();

  const itemId = params.item_id;
  const sessionId = searchParams.get("session_id") || "";
  const sessionCode = searchParams.get("session_code") || "";
  const studentName = searchParams.get("student_name") || "";

  const [item, setItem] = useState<QuizItemPublic | null>(null);
  const [numerical, setNumerical] = useState("");
  const [explanation, setExplanation] = useState("");
  const [loadingItem, setLoadingItem] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<StudentSubmissionResponse | null>(null);

  const charCount = explanation.length;
  const missingContext = !sessionId || !studentName || !sessionCode;

  const languageHints = useMemo(
    () => [
      {
        code: "EN",
        title: "English (required now)",
        body: "Write your steps in English for this phase — e.g. “I added the numerators because the denominators are the same.”",
      },
      {
        code: "FIL",
        title: "Filipino",
        body: "Supported later. For now, translate your reasoning into English before submitting.",
      },
      {
        code: "TL",
        title: "Taglish",
        body: "Mixed EN/FIL is common in class talk, but the evaluator currently accepts English explanations only.",
      },
    ],
    []
  );

  // Load the public prompt for this item from the active quiz room.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!sessionCode) {
        setLoadingItem(false);
        setError("Missing session context. Join a room first via /join.");
        return;
      }
      setLoadingItem(true);
      setError(null);
      try {
        const quiz = await api.joinQuiz(sessionCode);
        const found = quiz.items.find((row) => row.id === itemId) || null;
        if (!cancelled) {
          if (!found) {
            setError("This item is not part of the active quiz room.");
          }
          setItem(found);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load assessment item.");
        }
      } finally {
        if (!cancelled) setLoadingItem(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [itemId, sessionCode]);

  /** Submit dual-input answer to POST /api/v1/assessments/submit. */
  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting || missingContext || !item) return;
    setSubmitting(true);
    setError(null);
    setResult(null);
    try {
      const response = await api.submitAssessment({
        session_id: sessionId,
        student_name: studentName,
        item_id: itemId,
        student_numerical: numerical.trim(),
        student_explanation: explanation.trim(),
      });
      setResult(response);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submission failed.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loadingItem) {
    return <p className="text-[var(--mg-muted)]">Loading MATATAG item…</p>;
  }

  return (
    <section className="animate-rise space-y-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--mg-accent)]">
          Student assessment
        </p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight">
          Dual-input response
        </h1>
        <p className="mt-2 text-sm text-[var(--mg-muted)]">
          {studentName ? `${studentName} · ` : ""}
          Room {sessionCode || "—"}
        </p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertTitle>Something went wrong</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {item ? (
        <div className="border-l-4 border-[var(--mg-accent)] bg-[var(--mg-surface)] px-4 py-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--mg-accent)]">
            {item.topic} · Grade {item.grade_level} · Item {item.sequence_order}
          </p>
          <p className="mt-3 text-lg leading-relaxed text-[var(--mg-ink)]">{item.prompt}</p>
        </div>
      ) : (
        !error && <p className="text-[var(--mg-muted)]">Item prompt unavailable.</p>
      )}

      <form onSubmit={onSubmit} className="space-y-6">
        <div className="space-y-2">
          <Label htmlFor="student_numerical">Numerical answer</Label>
          <Input
            id="student_numerical"
            inputMode="decimal"
            value={numerical}
            onChange={(e) => setNumerical(e.target.value)}
            placeholder="e.g. 3/4 or 0.5"
            required
            disabled={submitting || !item}
          />
          <p className="text-xs text-[var(--mg-muted)]">
            Fractions and decimals are accepted (e.g. 2/4, 1/2, 0.5).
          </p>
        </div>

        <div className="space-y-2">
          <div className="flex items-end justify-between gap-3">
            <Label htmlFor="student_explanation">Typed explanation</Label>
            <span
              className={`text-xs tabular-nums ${
                charCount > EXPLANATION_MAX ? "text-[var(--mg-warn)]" : "text-[var(--mg-muted)]"
              }`}
            >
              {charCount}/{EXPLANATION_MAX}
            </span>
          </div>
          <Textarea
            id="student_explanation"
            value={explanation}
            onChange={(e) => setExplanation(e.target.value.slice(0, EXPLANATION_MAX + 50))}
            placeholder="Explain your steps in English…"
            required
            minLength={3}
            maxLength={EXPLANATION_MAX}
            disabled={submitting || !item}
            className="min-h-36"
          />

          <div className="grid gap-3 sm:grid-cols-3">
            {languageHints.map((hint) => (
              <div
                key={hint.code}
                className="border-t border-[var(--mg-line)] pt-3 text-xs leading-relaxed text-[var(--mg-muted)]"
              >
                <p className="font-semibold text-[var(--mg-ink)]">
                  {hint.code} · {hint.title}
                </p>
                <p className="mt-1">{hint.body}</p>
              </div>
            ))}
          </div>
        </div>

        <Button
          type="submit"
          size="lg"
          disabled={
            submitting ||
            !item ||
            missingContext ||
            numerical.trim().length < 1 ||
            explanation.trim().length < 3 ||
            charCount > EXPLANATION_MAX
          }
        >
          {submitting ? "Evaluating…" : "Submit dual input"}
        </Button>
      </form>

      {result && (
        <div className="animate-rise space-y-3 border-t border-[var(--mg-line)] pt-6">
          <h2 className="font-display text-2xl font-semibold">Submission received</h2>
          <dl className="grid gap-3 sm:grid-cols-2">
            <div>
              <dt className="text-xs uppercase tracking-wider text-[var(--mg-muted)]">Numerical</dt>
              <dd className="mt-1 font-semibold">
                {result.is_num_correct ? "Correct" : "Incorrect"}
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-[var(--mg-muted)]">Reasoning</dt>
              <dd className="mt-1 font-semibold">{result.reasoning_label || "Pending"}</dd>
            </div>
          </dl>
          <p className="text-sm text-[var(--mg-muted)]">
            Your teacher can review topic competency and misconception tags on the dashboard.
          </p>
        </div>
      )}
    </section>
  );
}
