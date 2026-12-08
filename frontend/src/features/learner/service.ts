import "server-only";

import { customTests, openDemoWorkspace, readDemoWorkspace } from "@/features/demo/workspace";
import type { LearnerSubmission, OnboardingInput, SessionView, SubmissionResult } from "./contract";

const unavailable: SessionView = { status: "unavailable" };

async function assessmentFor(id: string) {
  const workspace = await readDemoWorkspace();
  return workspace?.learnerSessions.get(id);
}

export const learnerService = {
  async start(input: OnboardingInput) {
    const workspace = await openDemoWorkspace();
    if (input.testCode?.trim()) return customTests.join(workspace, input);
    const result = workspace.assessment.start(input);
    if (result.status === "started") workspace.learnerSessions.set(result.sessionId, workspace.assessment);
    return result;
  },
  async getSession(id: string): Promise<SessionView> {
    return (await assessmentFor(id))?.getSession(id) ?? unavailable;
  },
  async submit(id: string, input: LearnerSubmission): Promise<SubmissionResult> {
    return (await assessmentFor(id))?.submit(id, input) ?? { status: "current", session: unavailable };
  },
  async end(id: string): Promise<SessionView> {
    return (await assessmentFor(id))?.end(id) ?? unavailable;
  },
};
