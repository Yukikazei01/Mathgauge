"use server";

import { revalidatePath } from "next/cache";
import { testAnswers } from "@/features/demo/custom-test-answers";
import type { CreateCustomTestInput, CustomTestResult } from "@/features/demo/custom-test-contract";
import { customTests } from "@/features/demo/workspace";
import { requireTeacherDemoAccess } from "./demo-access";
import { syntheticBank } from "./item-bank-fixtures";

export async function publishCustomTest(input: CreateCustomTestInput): Promise<CustomTestResult> {
  const access = await requireTeacherDemoAccess("/teacher/tests");
  if (access.workspace !== "sample") return { status: "invalid", message: "The item bank is unavailable in this demo workspace." };

  const catalog = syntheticBank.flatMap(({ id, topic, itemGrade, difficulty, prompt, answerKey, expectedReasoning, acceptedAnswerFormat }) => {
    const outcomes = testAnswers[id as keyof typeof testAnswers];
    return outcomes ? [{ id, topic, itemGrade, difficulty, prompt, answerKey, expectedReasoning, acceptedAnswerFormat, outcomes }] : [];
  });
  const result = customTests.create(access, input, catalog);
  if (result.status === "created") revalidatePath("/teacher/tests");
  return result;
}
