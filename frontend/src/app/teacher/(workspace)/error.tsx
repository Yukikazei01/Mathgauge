"use client";

import Link from "next/link";
import { Card, PageHeader } from "@/components/workspace";

export default function TeacherWorkspaceError({ reset }: { error: Error; reset: () => void }) {
  return (
    <Card className="teacher-section">
      <PageHeader title="Teacher records unavailable" description="We couldn’t load this view. Try again or choose another demo state." />
      <div className="teacher-actions">
        <button className="action" type="button" onClick={reset}>Try again</button>
        <Link href="/teacher/login" className="text-link">Choose a demo state</Link>
      </div>
    </Card>
  );
}
