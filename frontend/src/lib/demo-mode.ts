import "server-only";

import { notFound } from "next/navigation";
import { connection } from "next/server";

export async function requireDemoMode() {
  await connection();
  if (process.env.NODE_ENV === "production" && process.env.MATHGAUGE_DEMO_ENABLED !== "1") {
    notFound();
  }
}
