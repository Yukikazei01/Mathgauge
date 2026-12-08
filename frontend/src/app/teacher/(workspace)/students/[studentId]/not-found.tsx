import { ActionLink, Card, PageHeader } from "@/components/workspace";

export default function LearnerNotFound() {
  return (
    <Card className="teacher-section">
      <PageHeader title="Learner record not found" description="This participant code has no record in the current demo workspace." />
      <ActionLink href="/teacher/students">Return to learners</ActionLink>
    </Card>
  );
}
