import type { Metadata } from "next";
import { ActionLink, Card, EntryHeader, PageHeader, StatusBadge } from "@/components/workspace";
import { demoSignIn, demoSignOut } from "@/features/teacher/actions";
import { getTeacherDemoAccess, teacherDestination } from "@/features/teacher/demo-access";

export const metadata: Metadata = { title: "Teacher sign in" };

export default async function TeacherLoginPage({ searchParams }: { searchParams: Promise<{ next?: string; state?: string }> }) {
  const params = await searchParams;
  const access = await getTeacherDemoAccess();
  const destination = teacherDestination(params.next);
  return (
    <>
      <EntryHeader />
      <main id="main-content" tabIndex={-1} className="entry-main entry-main-narrow">
        <Card className="entry-panel">
          <StatusBadge>Mock sign-in</StatusBadge>
          <PageHeader title="Teacher sign in" description="Use a demo role to open synthetic assessment records. No email or password is needed." />
          {access.state === "expired" && <p className="form-alert" role="status">Your demo session expired. Sign in again to continue.</p>}
          {access.state === "signed-out" && params.state === "signed-out" && <p role="status">You’re signed out. Choose a demo role to continue.</p>}
          {access.state === "signed-in" && (
            <div className="teacher-actions">
              <ActionLink href={destination}>Continue as {access.role}</ActionLink>
              <form action={demoSignOut}><button className="action action-secondary">Sign out</button></form>
            </div>
          )}
          <form action={demoSignIn} className="form-stack">
            <input name="next" type="hidden" value={destination} />
            <button name="scenario" value="teacher" className="action">Sign in as demo teacher</button>
            <details className="teacher-disclosure">
              <summary>Other demo states</summary>
              <div className="teacher-actions">
                <button name="scenario" value="administrator" className="action action-secondary">Administrator</button>
                <button name="scenario" value="unauthorized" className="action action-secondary">Unauthorized role</button>
                <button name="scenario" value="expired" className="action action-secondary">Expired session</button>
                <button name="scenario" value="empty" className="action action-secondary">Empty workspace</button>
                <button name="scenario" value="unavailable" className="action action-secondary">Service error</button>
              </div>
            </details>
          </form>
        </Card>
      </main>
    </>
  );
}
