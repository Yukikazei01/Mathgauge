import { randomBytes } from "node:crypto";
import { assessmentTopics } from "../../lib/domain";
import { QUESTION_CAP, type OnboardingInput, type OnboardingResult } from "../learner/contract";
import { validateOnboarding, type DemoAssessmentService } from "./assessment-service";
import type { CreateCustomTestInput, CustomTestResult, CustomTestSummary, FixedTest } from "./custom-test-contract";
import type { TeacherAssessmentItem } from "./evaluation";

export type CustomTestWorkspace = {
  id: string;
  expiresAt: number;
  assessment: DemoAssessmentService;
  learnerSessions: Map<string, DemoAssessmentService>;
};

export type TestCatalogItem = TeacherAssessmentItem & { topic: FixedTest["topic"] };

type Attempt = { workspaceId: string; sessionId: string };
type PublishedTest = {
  owner: CustomTestWorkspace;
  summary: CustomTestSummary;
  definition: FixedTest;
  attempts: Map<string, Attempt[]>;
};

const normalizeCode = (code: string) => code.trim().toUpperCase();

export function createCustomTestStore(now = Date.now, makeCode = () => `MT-${randomBytes(4).toString("hex").toUpperCase()}`) {
  const tests = new Map<string, PublishedTest>();

  function removeExpiredTests() {
    const time = now();
    for (const [code, test] of tests) {
      if (test.owner.expiresAt <= time) tests.delete(code);
    }
  }

  return {
    list(owner: CustomTestWorkspace): readonly CustomTestSummary[] {
      removeExpiredTests();
      return [...tests.values()].filter((test) => test.owner.id === owner.id).map((test) => test.summary).reverse();
    },

    create(owner: CustomTestWorkspace, input: CreateCustomTestInput, catalog: readonly TestCatalogItem[]): CustomTestResult {
      if (!input || typeof input.title !== "string" || typeof input.attemptLimit !== "string" || !Array.isArray(input.itemIds)) {
        return { status: "invalid", message: "Enter a test name, topic, attempt limit, and questions." };
      }
      const title = input.title.trim();
      const topic = assessmentTopics.find((entry) => entry === input.topic);
      const rawLimit = input.attemptLimit.trim();
      const attemptLimit = rawLimit ? Number(rawLimit) : 1;
      if (!title || title.length > 80) return { status: "invalid", message: "Enter a test name between 1 and 80 characters." };
      if (!topic) return { status: "invalid", message: "Choose one topic." };
      if ((rawLimit && !/^\d+$/.test(rawLimit)) || !Number.isSafeInteger(attemptLimit) || attemptLimit < 1) {
        return { status: "invalid", message: "Enter a whole number of attempts of at least 1." };
      }
      const ids = new Set(input.itemIds);
      if (ids.size !== input.itemIds.length || !ids.size || ids.size > QUESTION_CAP) {
        return { status: "invalid", message: `Choose 1 to ${QUESTION_CAP} distinct questions.` };
      }

      const items: TestCatalogItem[] = [];
      for (const id of ids) {
        const item = catalog.find((entry) => entry.id === id && entry.topic === topic);
        if (!item) return { status: "invalid", message: "Every selected question must belong to the chosen topic." };
        items.push(item);
      }
      removeExpiredTests();
      let code = makeCode();
      while (tests.has(code)) code = makeCode();
      const summary: CustomTestSummary = {
        code, title, topic, attemptLimit,
        items: items.map(({ id, prompt, topic, itemGrade, difficulty }) => ({ id, prompt, topic, itemGrade, difficulty })),
      };
      tests.set(code, {
        owner, summary, definition: { code, title, topic, items: structuredClone(items), expiresAt: owner.expiresAt }, attempts: new Map(),
      });
      return { status: "created", test: summary };
    },

    join(workspace: CustomTestWorkspace, input: OnboardingInput): OnboardingResult {
      removeExpiredTests();
      const test = tests.get(normalizeCode(input.testCode ?? ""));
      if (!test) return { status: "invalid", errors: { testCode: "This test code is invalid or has expired." } };

      const validated = validateOnboarding(input, test.definition.topic);
      if (validated.status === "invalid") return validated;
      const attempts = test.attempts.get(validated.participantCode) ?? [];
      const last = attempts.at(-1);
      if (last && test.owner.assessment.getSession(last.sessionId).status === "active") {
        if (last.workspaceId !== workspace.id) {
          return { status: "invalid", errors: { participantCode: "An attempt is already open for this participant code. Return to the browser that started it." } };
        }
        return { status: "started", sessionId: last.sessionId };
      }
      if (attempts.length >= test.summary.attemptLimit) {
        return { status: "invalid", errors: { participantCode: "This participant code has used all attempts for this test." } };
      }

      const started = test.owner.assessment.startFixed(input, test.definition);
      if (started.status === "started") {
        attempts.push({ workspaceId: workspace.id, sessionId: started.sessionId });
        test.attempts.set(validated.participantCode, attempts);
        workspace.learnerSessions.set(started.sessionId, test.owner.assessment);
      }
      return started;
    },
  };
}
