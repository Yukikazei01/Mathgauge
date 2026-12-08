"use client";

import { useRef, useState, type FormEvent } from "react";
import { FocusOnRender } from "@/components/focus-on-render";
import { itemDifficultyLabels, assessmentTopics } from "@/lib/domain";
import { QUESTION_CAP } from "@/features/learner/contract";
import type { CustomTestSummary, TestBankItem } from "@/features/demo/custom-test-contract";
import { publishCustomTest } from "./custom-test-action";

export function CustomTestBuilder({ bank }: { bank: readonly TestBankItem[] }) {
  const [title, setTitle] = useState("");
  const [topic, setTopic] = useState("");
  const [limit, setLimit] = useState("1");
  const [selection, setSelection] = useState<string[]>([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [created, setCreated] = useState<CustomTestSummary | null>(null);
  const busy = useRef(false);
  const items = bank.filter((item) => item.topic === topic);
  const selected = selection.flatMap((id) => items.filter((item) => item.id === id));

  function move(index: number, direction: number) {
    setSelection((previous) => {
      const next = [...previous];
      [next[index], next[index + direction]] = [next[index + direction], next[index]];
      return next;
    });
  }

  async function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setError("");
    setCreated(null);
    try {
      const result = await publishCustomTest({ title, topic, attemptLimit: limit, itemIds: selection });
      if (result.status === "invalid") {
        setError(result.message);
      } else {
        setCreated(result.test);
        setTitle("");
        setLimit("1");
        setSelection([]);
      }
    } catch {
      setError("The save could not be confirmed. Check Published tests before trying again.");
    } finally {
      setPending(false);
      busy.current = false;
    }
  }

  return (
    <form className="form-stack" onSubmit={publish} aria-busy={pending}>
      <fieldset className="form-stack" disabled={pending}>
        <legend className="sr-only">Test settings</legend>
        <div className="teacher-filter">
          <div className="field"><label htmlFor="test-title">Test name</label>
            <input id="test-title" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={80} required />
          </div>
          <div className="field"><label htmlFor="test-topic">Topic</label>
            <select id="test-topic" value={topic} required onChange={(event) => { setTopic(event.target.value); setSelection([]); }}>
              <option value="">Choose a topic</option>
              {assessmentTopics.filter((entry) => bank.some((item) => item.topic === entry)).map((entry) => <option key={entry}>{entry}</option>)}
            </select>
          </div>
          <div className="field"><label htmlFor="test-limit">Attempts per learner</label>
            <input id="test-limit" type="number" min={1} step={1} value={limit} onChange={(event) => setLimit(event.target.value)} />
          </div>
        </div>
        {topic && <fieldset className="test-questions">
          <legend>Item bank questions</legend>
          {items.map((item) => (
            <label key={item.id} className="test-question">
              <input type="checkbox" checked={selection.includes(item.id)}
                disabled={selection.length >= QUESTION_CAP && !selection.includes(item.id)}
                onChange={(event) => {
                  const checked = event.target.checked;
                  setSelection((previous) => checked ? [...previous, item.id] : previous.filter((id) => id !== item.id));
                }} />
              <span>{item.prompt}<small>Grade {item.itemGrade} · {itemDifficultyLabels[item.difficulty]}</small></span>
            </label>
          ))}
        </fieldset>}
        {selected.length > 0 && <section aria-labelledby="test-order">
          <h3 id="test-order" className="teacher-label">Question order</h3>
          <ol className="test-question-order">
            {selected.map((item, index) => (
              <li key={item.id}>
                <span>{index + 1}. {item.prompt}</span>
                {selected.length > 1 && <div className="teacher-actions">
                  <button className="action action-secondary" type="button" disabled={index === 0}
                    aria-label={`Move question ${index + 1} up`} onClick={() => move(index, -1)}>Move up</button>
                  <button className="action action-secondary" type="button" disabled={index === selected.length - 1}
                    aria-label={`Move question ${index + 1} down`} onClick={() => move(index, 1)}>Move down</button>
                </div>}
              </li>
            ))}
          </ol>
        </section>}
      </fieldset>
      {error && <p id="test-create-error" className="form-alert" role="alert" tabIndex={-1}>
        <FocusOnRender targetId="test-create-error" />{error}
      </p>}
      {created && <p id="test-created" className="review-saved" role="status" tabIndex={-1}>
        <FocusOnRender targetId="test-created" /> Published {created.title}. Test code <strong className="room-code">{created.code}</strong>
      </p>}
      <button className="action" type="submit" disabled={pending || !selection.length}>{pending ? "Publishing…" : "Publish test"}</button>
    </form>
  );
}
