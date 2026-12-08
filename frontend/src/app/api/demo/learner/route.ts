import { requireDemoMode } from "@/lib/demo-mode";
import { learnerService } from "@/features/learner/service";

export async function POST(request: Request) {
  await requireDemoMode();
  const input: unknown = await request.json().catch(() => null);
  if (!input || typeof input !== "object" ||
      !("participantCode" in input) || typeof input.participantCode !== "string" ||
      ("testCode" in input && typeof input.testCode !== "string") ||
      !("grade" in input) || typeof input.grade !== "string" ||
      !("topic" in input) || typeof input.topic !== "string" ||
      !("facilitatorConfirmed" in input) || typeof input.facilitatorConfirmed !== "boolean") {
    return Response.json({ error: "Invalid onboarding request" }, { status: 400 });
  }

  return Response.json(await learnerService.start({
    participantCode: input.participantCode,
    testCode: "testCode" in input && typeof input.testCode === "string" ? input.testCode : undefined,
    grade: input.grade,
    topic: input.topic,
    facilitatorConfirmed: input.facilitatorConfirmed,
  }));
}
