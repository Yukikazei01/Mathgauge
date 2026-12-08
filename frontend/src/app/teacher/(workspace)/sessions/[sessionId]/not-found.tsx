import { ActionLink, Card, PageHeader } from "@/components/workspace";

export default function SessionNotFound() {
  return (
    <Card className="teacher-section">
      <PageHeader title="Session record not found" description="This assessment session is unavailable in the current demo workspace." />
      <ActionLink href="/teacher/dashboard">Return to dashboard</ActionLink>
    </Card>
  );
}
