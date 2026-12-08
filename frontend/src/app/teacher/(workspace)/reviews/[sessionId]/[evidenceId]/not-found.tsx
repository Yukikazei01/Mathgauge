import { ActionLink, Card, PageHeader } from "@/components/workspace";

export default function ReviewNotFound() {
  return (
    <Card className="teacher-section">
      <PageHeader title="Response unavailable" description="This item does not have a review record in the current workspace." />
      <ActionLink href="/teacher/reviews">Return to review queue</ActionLink>
    </Card>
  );
}
