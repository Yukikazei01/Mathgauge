"use client";

import { ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { startLearnerSession } from "./client";
import { assessmentTopics, DEMO_PARTICIPANT_CODE, type OnboardingInput } from "./contract";

const fields: Record<keyof OnboardingInput, string> = {
  testCode: "assessment-test-code",
  participantCode: "participant-code",
  grade: "learner-grade",
  topic: "assessment-topic",
  facilitatorConfirmed: "facilitator-confirmation",
};

export function OnboardingForm({ initialTestCode }: { initialTestCode: string }) {
  const router = useRouter();
  const [values, setValues] = useState<OnboardingInput>({
    participantCode: "", testCode: initialTestCode, grade: "", topic: "", facilitatorConfirmed: false,
  });
  const [errors, setErrors] = useState<Partial<Record<keyof OnboardingInput, string>>>({});
  const [failure, setFailure] = useState(false);
  const [pending, setPending] = useState(false);
  const locked = useRef(false);
  const submitButton = useRef<HTMLButtonElement>(null);
  const hasTestCode = Boolean(values.testCode?.trim());

  function change<Field extends keyof OnboardingInput>(field: Field, value: OnboardingInput[Field]) {
    setValues((previous) => ({ ...previous, [field]: value }));
    setErrors((previous) => ({ ...previous, [field]: undefined }));
  }

  async function start(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked.current) return;
    locked.current = true;
    setPending(true);
    setFailure(false);

    try {
      const result = await startLearnerSession(values);
      if (result.status === "started") {
        router.push(`/student/assessment/${result.sessionId}`);
        return;
      }
      setErrors(result.errors);
      const first = (Object.keys(fields) as (keyof OnboardingInput)[]).find((field) => result.errors[field]);
      if (first) requestAnimationFrame(() => document.getElementById(fields[first])?.focus());
    } catch {
      setFailure(true);
      requestAnimationFrame(() => submitButton.current?.focus());
    }

    locked.current = false;
    setPending(false);
  }

  function fieldError(field: keyof OnboardingInput) {
    return errors[field] && <p className="field-error" id={`${fields[field]}-error`}>{errors[field]}</p>;
  }

  return (
    <form className="form-stack" onSubmit={start} noValidate aria-busy={pending}>
      <fieldset disabled={pending} className="form-stack">
        <div className="field">
          <label htmlFor={fields.testCode}>Test code (optional)</label>
          <input id={fields.testCode} className="room-code" value={values.testCode ?? ""} onChange={(event) => change("testCode", event.target.value)} autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={24} aria-invalid={Boolean(errors.testCode)} aria-describedby={errors.testCode ? "assessment-test-code-error test-code-hint" : "test-code-hint"} />
          {fieldError("testCode")}
          <p id="test-code-hint" className="field-hint">Enter the code your teacher shared to take their fixed test.</p>
        </div>
        <div className="field">
          <label htmlFor={fields.participantCode}>Participant code</label>
          <input id={fields.participantCode} className="room-code" value={values.participantCode} onChange={(event) => change("participantCode", event.target.value)} autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={32} required aria-invalid={Boolean(errors.participantCode)} aria-describedby={errors.participantCode ? "participant-code-error participant-hint" : "participant-hint"} />
          {fieldError("participantCode")}
          <p id="participant-hint" className="field-hint">{hasTestCode ? "Use the same participant code each time you take this test." : <>Demo code <strong className="room-code">{DEMO_PARTICIPANT_CODE}</strong></>}</p>
        </div>
        <div className="field">
          <label htmlFor={fields.grade}>Grade</label>
          <select id={fields.grade} value={values.grade} onChange={(event) => change("grade", event.target.value)} required aria-invalid={Boolean(errors.grade)} aria-describedby={errors.grade ? "learner-grade-error" : undefined}>
            <option value="">Select a grade</option>
            <option value="5">Grade 5</option>
            <option value="6">Grade 6</option>
          </select>
          {fieldError("grade")}
        </div>
        {!hasTestCode && <div className="field">
          <label htmlFor={fields.topic}>Topic</label>
          <select id={fields.topic} value={values.topic} onChange={(event) => change("topic", event.target.value)} required aria-invalid={Boolean(errors.topic)} aria-describedby={errors.topic ? "assessment-topic-error" : undefined}>
            <option value="">Select a topic</option>
            {assessmentTopics.map((topic) => <option key={topic}>{topic}</option>)}
          </select>
          {fieldError("topic")}
        </div>}
        <div className="confirmation-field">
          <label htmlFor={fields.facilitatorConfirmed}>
            <input id={fields.facilitatorConfirmed} type="checkbox" checked={values.facilitatorConfirmed} onChange={(event) => change("facilitatorConfirmed", event.target.checked)} required aria-invalid={Boolean(errors.facilitatorConfirmed)} aria-describedby={errors.facilitatorConfirmed ? "facilitator-confirmation-error" : undefined} />
            <span><strong>Facilitator confirmation</strong><br />I confirm that consent and assent were recorded.</span>
          </label>
          {fieldError("facilitatorConfirmed")}
        </div>
      </fieldset>
      {failure && <p className="form-alert" role="alert">We couldn’t start the assessment. Your entries are still here. Please try again.</p>}
      <button ref={submitButton} type="submit" className="action" disabled={pending}>
        {pending ? "Starting…" : "Start assessment"}<ArrowRight size={17} aria-hidden="true" />
      </button>
    </form>
  );
}
