import "server-only";

import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import type { ItemBankReview } from "../teacher/item-bank-contract";
import type { ReviewStore } from "../teacher/review-state";
import { createDemoAssessmentService, type DemoAssessmentService } from "./assessment-service";
import { createCustomTestStore, type CustomTestWorkspace } from "./custom-test-store";

type Workspace = CustomTestWorkspace & {
  reviews: ReviewStore;
  itemBankReviews: Map<string, ItemBankReview>;
};

const COOKIE_NAME = "mathgauge_demo_workspace";
const LIFETIME = 2 * 60 * 60 * 1000;
const state = globalThis as typeof globalThis & {
  mathGaugeDemoWorkspaces?: Map<string, Workspace>;
  mathGaugeCustomTests?: ReturnType<typeof createCustomTestStore>;
};
const workspaces = (state.mathGaugeDemoWorkspaces ??= new Map<string, Workspace>());
export const customTests = (state.mathGaugeCustomTests ??= createCustomTestStore());

export async function readDemoWorkspace(): Promise<Workspace | null> {
  const id = (await cookies()).get(COOKIE_NAME)?.value;
  const workspace = id ? workspaces.get(id) : undefined;
  return workspace && workspace.expiresAt > Date.now() ? workspace : null;
}

export async function openDemoWorkspace() {
  const current = await readDemoWorkspace();
  if (current) return current;
  const now = Date.now();
  for (const [id, workspace] of workspaces) {
    if (workspace.expiresAt <= now) workspaces.delete(id);
  }
  const id = randomUUID();
  const workspace: Workspace = {
    id, assessment: createDemoAssessmentService(), learnerSessions: new Map<string, DemoAssessmentService>(),
    reviews: new Map(), itemBankReviews: new Map(), expiresAt: now + LIFETIME,
  };
  workspaces.set(id, workspace);
  (await cookies()).set(COOKIE_NAME, id, {
    path: "/", httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production",
  });
  return workspace;
}
