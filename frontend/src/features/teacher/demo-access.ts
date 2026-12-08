import "server-only";

import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { requireDemoMode } from "@/lib/demo-mode";
import type { TeacherRole } from "./contract";
import { openDemoWorkspace, readDemoWorkspace } from "../demo/workspace";

const DEMO_COOKIE = "mathgauge_teacher_demo";
const SESSION_AGE = 30 * 60 * 1000;
const COOKIE_AGE = 60 * 60;

type Workspace = "sample" | "empty" | "unavailable";
type DemoSession = {
  role: TeacherRole | "observer";
  workspace: Workspace;
  expiresAt: number;
};
type DemoWorkspace = NonNullable<Awaited<ReturnType<typeof readDemoWorkspace>>>;
type Access =
  | { state: "signed-out" | "expired" | "forbidden" }
  | ({ state: "signed-in"; role: TeacherRole; workspace: Workspace } & DemoWorkspace);

const scenarios = {
  teacher: { role: "teacher", workspace: "sample" },
  administrator: { role: "administrator", workspace: "sample" },
  unauthorized: { role: "observer", workspace: "sample" },
  expired: { role: "teacher", workspace: "sample" },
  empty: { role: "teacher", workspace: "empty" },
  unavailable: { role: "teacher", workspace: "unavailable" },
} as const satisfies Record<string, Pick<DemoSession, "role" | "workspace">>;

const demoState = globalThis as typeof globalThis & { mathGaugeTeacherDemoSessions?: Map<string, DemoSession> };
const sessions = (demoState.mathGaugeTeacherDemoSessions ??= new Map());

export function teacherDestination(value: unknown) {
  const fallback = "/teacher/dashboard";
  if (typeof value !== "string" || value.length > 512 || !value.startsWith("/teacher/")) return fallback;

  const base = "https://mathgauge.invalid";
  const destination = new URL(value, base);
  if (destination.origin !== base ||
      !/^\/teacher\/(?:dashboard|students(?:\/[a-z0-9-]+)?|sessions\/[a-z0-9-]+|reviews(?:\/[a-z0-9-]+\/[a-z0-9-]+)?|item-bank(?:\/[a-z0-9-]+)?|tests|reports)$/.test(destination.pathname)) {
    return fallback;
  }
  return destination.pathname + destination.search;
}

export const getTeacherDemoAccess = cache(async (): Promise<Access> => {
  await requireDemoMode();
  const token = (await cookies()).get(DEMO_COOKIE)?.value;
  if (!token) return { state: "signed-out" };
  const session = sessions.get(token);
  if (!session || session.expiresAt <= Date.now()) return { state: "expired" };
  if (session.role === "observer") return { state: "forbidden" };
  const workspace = await readDemoWorkspace();
  if (!workspace) return { state: "expired" };
  return { state: "signed-in", role: session.role, workspace: session.workspace, ...workspace };
});

export async function requireTeacherDemoAccess(path: string) {
  const access = await getTeacherDemoAccess();
  const next = teacherDestination(path);
  if (access.state === "signed-in") return access;
  if (access.state === "forbidden") redirect(`/teacher/forbidden?${new URLSearchParams({ next })}`);
  redirect(`/teacher/login?${new URLSearchParams({ next, state: access.state })}`);
}

export async function openTeacherDemo(scenario: unknown) {
  await requireDemoMode();
  if (typeof scenario !== "string" || !Object.hasOwn(scenarios, scenario)) return;

  const jar = await cookies();
  const current = jar.get(DEMO_COOKIE)?.value;
  if (current) sessions.delete(current);

  const now = Date.now();
  for (const [token, session] of sessions) {
    if (session.expiresAt <= now) sessions.delete(token);
  }

  await openDemoWorkspace();
  const token = randomUUID();
  sessions.set(token, {
    ...scenarios[scenario as keyof typeof scenarios],
    expiresAt: scenario === "expired" ? now - 1 : now + SESSION_AGE,
  });
  jar.set(DEMO_COOKIE, token, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production",
    path: "/teacher", maxAge: COOKIE_AGE,
  });
}

export async function closeTeacherDemo() {
  await requireDemoMode();
  const jar = await cookies();
  const token = jar.get(DEMO_COOKIE)?.value;
  if (token) sessions.delete(token);
  jar.set(DEMO_COOKIE, "", {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production",
    path: "/teacher", maxAge: 0,
  });
}
