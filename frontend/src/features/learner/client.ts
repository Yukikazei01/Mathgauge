import type { LearnerSubmission, OnboardingInput, OnboardingResult, SessionView, SubmissionResult } from "./contract";

async function post<Result>(url: string, body: object): Promise<Result> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error("The assessment service is temporarily unavailable.");
  return response.json() as Promise<Result>;
}

export const startLearnerSession = (input: OnboardingInput) => post<OnboardingResult>("/api/demo/learner", input);

export const submitLearnerResponse = (sessionId: string, input: LearnerSubmission) =>
  post<SubmissionResult>(`/api/demo/learner/${encodeURIComponent(sessionId)}`, { action: "submit", ...input });

export const endLearnerSession = (sessionId: string) =>
  post<SessionView>(`/api/demo/learner/${encodeURIComponent(sessionId)}`, { action: "end" });
