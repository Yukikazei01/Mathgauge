import type { Metadata } from "next";
import Link from "next/link";
import { Card, EmptyState, PageHeader } from "@/components/workspace";
import { customTests } from "@/features/demo/workspace";
import { CustomTestBuilder } from "@/features/teacher/custom-test-builder";
import { requireTeacherDemoAccess } from "@/features/teacher/demo-access";
import { getItemBankService } from "@/features/teacher/item-bank-service";

export const metadata: Metadata = { title: "Custom tests" };

export default async function CustomTestsPage() {
  const access = await requireTeacherDemoAccess("/teacher/tests");
  const { items } = await (await getItemBankService("/teacher/tests")).listItems({});
  const tests = access.workspace === "sample" ? customTests.list(access) : [];
  const bank = items.map(({ id, prompt, topic, itemGrade, difficulty }) => ({ id, prompt, topic, itemGrade, difficulty }));

  return (
    <>
      <PageHeader title="Custom tests" description="Choose questions from one topic and share a code. Every learner sees the questions in the order you set." />
      {bank.length > 0 ? <Card className="teacher-section">
        <h2>Create a test</h2>
        <CustomTestBuilder bank={bank} />
      </Card> : <EmptyState title="No questions available" description="This demo workspace has no item bank questions." />}
      <section aria-labelledby="published-tests" className="card teacher-section">
        <h2 id="published-tests">Published tests</h2>
        {tests.length === 0 && <p className="field-hint">Test codes appear here after publishing.</p>}
        <ul className="review-queue">
          {tests.map((test) => (
            <li key={test.code} className="test-published">
              <h3>{test.title}</h3>
              <p>{test.topic} · {test.items.length} {test.items.length === 1 ? "question" : "questions"} · {test.attemptLimit} {test.attemptLimit === 1 ? "attempt" : "attempts"} per learner</p>
              <p>Test code <strong className="room-code">{test.code}</strong></p>
              <Link className="text-link" href={`/student/onboarding?testCode=${encodeURIComponent(test.code)}`}>Learner entry for {test.title}</Link>
              <details className="teacher-disclosure">
                <summary>Question order</summary>
                <ol className="list-decimal pl-6">{test.items.map(({ id, prompt }) => <li key={id}>{prompt}</li>)}</ol>
              </details>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
