"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { closeTeacherDemo, openTeacherDemo, teacherDestination } from "./demo-access";
import type { ReviewSave, ReviewSaveResult } from "./review-contract";
import { getTeacherService } from "./service";

export async function demoSignIn(data: FormData) {
  await openTeacherDemo(data.get("scenario"));
  redirect(teacherDestination(data.get("next")));
}

export async function demoSignOut() {
  await closeTeacherDemo();
  redirect("/teacher/login?state=signed-out");
}

export async function saveItemReview(sessionId: string, evidenceId: string, input: ReviewSave): Promise<ReviewSaveResult> {
  const path = `/teacher/reviews/${encodeURIComponent(sessionId)}/${encodeURIComponent(evidenceId)}`;
  const service = await getTeacherService(path);
  const result = await service.saveItemReview(sessionId, evidenceId, input);
  if (result.status === "saved" || result.status === "duplicate") {
    const session = await service.getSession(sessionId);
    revalidatePath(path);
    revalidatePath("/teacher/dashboard");
    revalidatePath("/teacher/reviews");
    if (session) {
      revalidatePath(`/teacher/sessions/${session.id}`);
      revalidatePath(`/teacher/students/${session.learnerId}`);
    }
  }
  return result;
}
