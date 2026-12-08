"use client";

import { useEffect } from "react";
import { clearDraft } from "./draft";

export function CompletionCleanup({ sessionId }: { sessionId: string }) {
  useEffect(() => clearDraft(sessionId), [sessionId]);
  return null;
}
