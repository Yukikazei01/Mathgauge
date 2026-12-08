"use client";

import { useEffect } from "react";
import { ActionLink, Card, PageHeader } from "@/components/workspace";
import { clearDraft } from "./draft";

export function SessionUnavailable({ sessionId }: { sessionId: string }) {
  useEffect(() => clearDraft(sessionId), [sessionId]);
  return (
    <Card className="entry-panel">
      <PageHeader title="Assessment session unavailable" description="This session link may have expired. Start a new assessment to continue." />
      <ActionLink href="/student/onboarding">Start a new assessment</ActionLink>
    </Card>
  );
}
