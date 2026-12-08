import type { Metadata } from "next";
import { ActionLink, Card, EntryHeader, PageHeader } from "@/components/workspace";
import { getTeacherDemoAccess, teacherDestination } from "@/features/teacher/demo-access";

export const metadata: Metadata = { title: "Teacher access forbidden" };

export default async function TeacherForbidden({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  await getTeacherDemoAccess();
  const { next } = await searchParams;

  return (
    <>
      <EntryHeader />
      <main id="main-content" tabIndex={-1} className="entry-main entry-main-narrow">
        <Card className="entry-panel">
          <PageHeader title="Access forbidden" description="This demo role cannot view teacher records. Use the teacher or administrator demo role to continue." />
          <ActionLink href={`/teacher/login?${new URLSearchParams({ next: teacherDestination(next) })}`}>Choose a demo role</ActionLink>
        </Card>
      </main>
    </>
  );
}
