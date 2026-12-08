"use client";

import { ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Card, PageHeader, StatusBadge } from "@/components/workspace";
import { SessionUnavailable } from "./session-unavailable";
import { endLearnerSession, submitLearnerResponse } from "./client";
import {
  ANSWER_LIMIT, EXPLANATION_LIMIT, QUESTION_CAP, type AnswerFormat, type LearnerSubmission, type SessionView,
} from "./contract";
import { clearDraft, readDraft, saveDraft, type Draft } from "./draft";

type ActiveSession = Extract<SessionView, { status: "active" }>;
type Feedback =
  | { status: "idle" | "saved" | "temporary-failure" }
  | { status: "validation-error"; field: keyof Draft; message: string };

const emptyDraft: Draft = { answer: "", explanation: "" };
const formatHelp: Record<AnswerFormat, string> = {
  number: "Use digits. You can use a slash for a fraction or a space before the fraction in a mixed number.",
  measurement: "Type a number or fraction. You can include a unit after it.",
  "shape-name": "Type the name of the shape in words.",
};

export function AssessmentForm({ initial }: { initial: ActiveSession }) {
  const router = useRouter();
  const [session, setSession] = useState<SessionView>(initial);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [attempt, setAttempt] = useState<LearnerSubmission | null>(null);
  const [feedback, setFeedback] = useState<Feedback>({ status: "idle" });
  const [confirmation, setConfirmation] = useState<"blank" | "end" | null>(null);
  const [pending, setPending] = useState<"submit" | "end" | null>(null);
  const [endFailed, setEndFailed] = useState(false);
  const busy = useRef(false);
  const answerField = useRef<HTMLInputElement>(null);
  const explanationField = useRef<HTMLTextAreaElement>(null);
  const submitButton = useRef<HTMLButtonElement>(null);
  const endButton = useRef<HTMLButtonElement>(null);
  const confirmEndButton = useRef<HTMLButtonElement>(null);
  const promptHeading = useRef<HTMLHeadingElement>(null);
  const endHeading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const saved = readDraft(initial.id, initial.item.id);
    if (!saved) return;
    setDraft({ answer: saved.answer, explanation: saved.explanation });
    setAttempt(saved.attempt);
    if (saved.attempt) setFeedback({ status: "temporary-failure" });
  }, [initial.id, initial.item.id]);

  if (session.status === "unavailable") return <SessionUnavailable sessionId={initial.id} />;
  if (session.status === "complete") return <p role="status">Opening your completion page…</p>;

  const { id, item, placement, position, topic, fixedTest } = session;
  const error = feedback.status === "validation-error" ? feedback : null;

  function edit(field: keyof Draft, value: string) {
    if (busy.current || attempt) return;
    const updated = { ...draft, [field]: value };
    setDraft(updated);
    saveDraft(id, { ...updated, itemId: item.id, attempt: null });
    if (error?.field === field || feedback.status === "saved") setFeedback({ status: "idle" });
    if (field === "explanation") setConfirmation(null);
  }

  function displayError(field: keyof Draft, message: string) {
    setFeedback({ status: "validation-error", field, message });
    requestAnimationFrame(() => (field === "answer" ? answerField : explanationField).current?.focus());
  }

  function openSession(next: SessionView, saved: boolean) {
    clearDraft(id);
    setDraft(emptyDraft);
    setAttempt(null);
    setConfirmation(null);
    setFeedback({ status: saved ? "saved" : "idle" });
    setSession(next);
    if (next.status === "complete") router.replace(`/student/complete/${next.id}`);
    if (next.status === "active") requestAnimationFrame(() => promptHeading.current?.focus());
  }

  async function submit(withoutExplanation = false) {
    if (busy.current) return;
    if (!attempt && !draft.answer.trim()) {
      displayError("answer", "Enter an answer.");
      return;
    }
    if (!attempt && !draft.explanation.trim() && !withoutExplanation) {
      setConfirmation("blank");
      displayError("explanation", "Add an explanation, or choose “Submit without explanation” to continue.");
      return;
    }

    const submission = attempt ?? {
      ...draft,
      submissionId: crypto.randomUUID(),
      itemId: item.id,
      withoutExplanation,
    };

    busy.current = true;
    setPending("submit");
    setFeedback({ status: "idle" });
    setAttempt(submission);
    saveDraft(id, { ...draft, itemId: item.id, attempt: submission });

    try {
      const result = await submitLearnerResponse(id, submission);
      if (result.status === "rejected") {
        setAttempt(null);
        setConfirmation(null);
        saveDraft(id, { ...draft, itemId: item.id, attempt: null });
        displayError(result.field, result.message);
      } else {
        openSession(result.session, result.status === "saved");
      }
    } catch {
      setFeedback({ status: "temporary-failure" });
      requestAnimationFrame(() => submitButton.current?.focus());
    } finally {
      busy.current = false;
      setPending(null);
    }
  }

  function askToEnd() {
    if (busy.current) return;
    setConfirmation("end");
    requestAnimationFrame(() => endHeading.current?.focus());
  }

  async function confirmEnd() {
    if (busy.current) return;
    busy.current = true;
    setPending("end");
    setEndFailed(false);
    try {
      openSession(await endLearnerSession(id), false);
    } catch {
      setEndFailed(true);
      requestAnimationFrame(() => confirmEndButton.current?.focus());
    } finally {
      busy.current = false;
      setPending(null);
    }
  }

  if (confirmation === "end") {
    return (
      <Card className="entry-panel">
        <h1 ref={endHeading} tabIndex={-1} className="assessment-title">End assessment?</h1>
        <p>Responses you’ve already submitted will be available for teacher review. Ending will close this session.</p>
        {endFailed && <p className="form-alert" role="alert">We couldn’t confirm that the session ended. Please try again.</p>}
        <div className="assessment-actions">
          <button type="button" className="action" disabled={Boolean(pending)} onClick={() => {
            setConfirmation(null);
            setEndFailed(false);
            requestAnimationFrame(() => endButton.current?.focus());
          }}>Continue assessment</button>
          <button ref={confirmEndButton} type="button" className="action action-secondary" disabled={Boolean(pending)} onClick={confirmEnd}>
            {pending === "end" ? "Ending…" : "Confirm end assessment"}
          </button>
        </div>
      </Card>
    );
  }

  const submitLabel = pending === "submit" ? "Submitting…" : attempt ? "Retry submission"
    : confirmation === "blank" ? "Submit without explanation" : "Submit response";
  const confirmBlank = confirmation === "blank" && !attempt;

  function submitFromForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submit();
  }

  return (
    <Card className="entry-panel">
      <PageHeader title={fixedTest?.title ?? topic} description={fixedTest ? topic : undefined} />
      <div className="assessment-meta">
        <p className="numeric">{fixedTest ? `Question ${position} of ${fixedTest.itemCount}` : `Question ${position} · up to ${QUESTION_CAP}`}</p>
        {fixedTest ? <StatusBadge>Fixed test</StatusBadge> : <StatusBadge>Placement: {placement}</StatusBadge>}
      </div>
      <h2 className="math-prompt" ref={promptHeading} tabIndex={-1}>{item.prompt}</h2>
      <div role="status" className={feedback.status === "saved" ? "saved-status" : "sr-only"}>
        {feedback.status === "saved" ? "Response saved." : pending === "submit" ? "Submitting response." : ""}
      </div>
      {feedback.status === "temporary-failure" && (
        <p className="form-alert" role="alert">We couldn’t confirm that your response was saved. Your answers are still here. Retry to check.</p>
      )}
      <form className="form-stack" noValidate onSubmit={submitFromForm} aria-busy={pending === "submit"}>
        <div className="field">
          <label htmlFor="assessment-answer">Answer</label>
          <input ref={answerField} id="assessment-answer" type="text" className="numeric" value={draft.answer}
            onChange={(event) => edit("answer", event.target.value)} autoComplete="off" maxLength={ANSWER_LIMIT} required
            readOnly={Boolean(attempt)} aria-invalid={error?.field === "answer"}
            aria-describedby={error?.field === "answer" ? "answer-error answer-hint" : "answer-hint"} />
          {error?.field === "answer" && <p id="answer-error" className="field-error" role="alert">{error.message}</p>}
          <p id="answer-hint" className="field-hint">{formatHelp[item.answerFormat]}</p>
        </div>
        <div className="field">
          <label htmlFor="assessment-explanation">Explain how you got your answer</label>
          <textarea ref={explanationField} id="assessment-explanation" rows={4} maxLength={EXPLANATION_LIMIT}
            value={draft.explanation} onChange={(event) => edit("explanation", event.target.value)} readOnly={Boolean(attempt)}
            aria-invalid={error?.field === "explanation"}
            aria-describedby={error?.field === "explanation" ? "explanation-error explanation-hint" : "explanation-hint"} />
          {error?.field === "explanation" && <p id="explanation-error" className="field-error" role="alert">{error.message}</p>}
          <p id="explanation-hint" className="field-hint">Describe the steps you used in English.</p>
        </div>
        <div className="assessment-actions">
          <button ref={submitButton} type={confirmBlank ? "button" : "submit"} className="action"
            onClick={confirmBlank ? () => void submit(true) : undefined} disabled={Boolean(pending)}>
            {submitLabel}<ArrowRight size={17} aria-hidden="true" />
          </button>
          <button ref={endButton} type="button" className="action action-secondary" disabled={Boolean(pending)} onClick={askToEnd}>
            End assessment
          </button>
        </div>
      </form>
    </Card>
  );
}
