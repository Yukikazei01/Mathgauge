import { requireDemoMode } from "@/lib/demo-mode";
import { learnerService } from "@/features/learner/service";

export async function POST(request: Request, context: { params: Promise<{ sessionId: string }> }) {
  await requireDemoMode();
  const { sessionId } = await context.params;
  const payload: unknown = await request.json().catch(() => null);

  if (!payload || typeof payload !== "object" || !("action" in payload)) {
    return Response.json({ error: "Invalid assessment request" }, { status: 400 });
  }

  if (payload.action === "end") return Response.json(await learnerService.end(sessionId));

  if (payload.action !== "submit" ||
      !("submissionId" in payload) || typeof payload.submissionId !== "string" ||
      !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(payload.submissionId) ||
      !("itemId" in payload) || typeof payload.itemId !== "string" ||
      !("answer" in payload) || typeof payload.answer !== "string" ||
      !("explanation" in payload) || typeof payload.explanation !== "string" ||
      !("withoutExplanation" in payload) || typeof payload.withoutExplanation !== "boolean") {
    return Response.json({ error: "Invalid response request" }, { status: 400 });
  }

  return Response.json(await learnerService.submit(sessionId, {
    submissionId: payload.submissionId,
    itemId: payload.itemId,
    answer: payload.answer,
    explanation: payload.explanation,
    withoutExplanation: payload.withoutExplanation,
  }));
}
