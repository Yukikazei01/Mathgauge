import { ActionLink, Card, PageHeader } from "@/components/workspace";

export default function ItemNotFound() {
  return (
    <Card className="teacher-section">
      <PageHeader title="Item unavailable" description="The current sample bank has no record for this item." />
      <ActionLink href="/teacher/item-bank">Return to item bank</ActionLink>
    </Card>
  );
}
