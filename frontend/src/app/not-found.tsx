import { ActionLink, Card, EntryHeader, PageHeader } from "@/components/workspace";

export default function NotFound() {
  return (
    <>
      <EntryHeader />
      <main id="main-content" tabIndex={-1} className="entry-main">
        <Card className="entry-panel">
          <PageHeader title="Page unavailable" description="Check the link or return to the MathGauge home page." />
          <ActionLink href="/">Back to MathGauge</ActionLink>
        </Card>
      </main>
    </>
  );
}
