import { Suspense } from "react";
import { StudentAssessClient } from "./student-assess-client";

/** Server wrapper providing Suspense for useSearchParams on the assess client. */
export default function StudentAssessPage() {
  return (
    <Suspense fallback={<p className="text-[var(--mg-muted)]">Loading assessment…</p>}>
      <StudentAssessClient />
    </Suspense>
  );
}
